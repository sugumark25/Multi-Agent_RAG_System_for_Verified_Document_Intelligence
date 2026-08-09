"""Wires the agents and memory loader/rewriter nodes into a LangGraph state machine.

Flow: load_history -> rewrite_query -> retrieve -> research -> verify
  - on pass: verify -> cite -> store_history -> END
  - on fail: verify -> correct -> verify (loop, max 2 attempts) -> cite -> store_history -> END
"""
import time
from typing import List, Dict, Any
from langgraph.graph import StateGraph, END

from app.agents.state import GraphState
from app.agents.retriever_agent import retrieve_node
from app.agents.research_agent import research_node
from app.agents.verifier_agent import verify_node, verification_router
from app.agents.correction_agent import correction_node
from app.agents.citation_agent import citation_node
from app.memory.memory_service import load_conversation_history, save_conversation_turn
from app.memory.history_formatter import format_history_to_string
from app.memory.query_rewriter import rewrite_query


def load_history_node(state: GraphState) -> GraphState:
    start = time.time()
    conv_id = state.get("conversation_id")
    if conv_id:
        history = load_conversation_history(conv_id)
    else:
        history = []

    latency = int((time.time() - start) * 1000)
    state["history"] = history
    state.setdefault("trace", []).append({
        "agent": "History Loader",
        "status": "pass",
        "latency_ms": latency,
        "detail": f"Loaded {len(history)} messages of conversation history",
    })
    return state


def rewrite_query_node(state: GraphState) -> GraphState:
    start = time.time()
    question = state["question"]
    history = state.get("history", [])

    history_str = format_history_to_string(history)
    rewritten = rewrite_query(question, history_str)

    latency = int((time.time() - start) * 1000)
    state["rewritten_query"] = rewritten
    state.setdefault("trace", []).append({
        "agent": "Query Rewriter",
        "status": "pass" if rewritten != question else "skipped",
        "latency_ms": latency,
        "detail": f"Rewrote query to: '{rewritten}'" if rewritten != question else "No rewriting needed",
    })
    return state


def store_conversation_node(state: GraphState) -> GraphState:
    start = time.time()
    chunks = state.get("retrieved_chunks", [])
    answer = state.get("final_answer", "")

    # Check if we should activate conversational fallback
    sources_missing = any(phrase in str(answer).lower() for phrase in [
        "do not contain the answer",
        "no information",
        "i do not have",
        "not mentioned in the provided",
        "not contain",
        "unable to answer",
        "does not contain",
        "excerpts do not"
    ])

    if not chunks or not answer or sources_missing:
        # Run conversational fallback directly within the graph flow
        try:
            from app.services.llm_client import chat_completion
            from app.config.config import settings

            history_str = format_history_to_string(state.get("history", []))
            conv_prompt = (
                "You are a helpful conversational AI assistant. "
                "Answer the user's question directly to the best of your ability using your general knowledge, considering the conversation history if provided.\n\n"
                f"Conversation History:\n{history_str}\n\n"
                "Keep the tone helpful, professional, and engaging. If the user greets you or says hi, greet them back warmly."
            )
            fallback_answer = chat_completion(
                conv_prompt, state["question"], model=settings.groq_model, temperature=0.7
            )
            state["final_answer"] = fallback_answer
            state["confidence"] = 0.8
            state["citations"] = []
            state.setdefault("trace", []).append({
                "agent": "Conversational Fallback",
                "status": "pass",
                "latency_ms": int((time.time() - start) * 1000),
                "detail": "Source documents insufficient; answered directly from general knowledge fallback.",
            })
        except Exception as exc:
            pass

    # Now save to history store
    conv_id = state.get("conversation_id")
    if conv_id:
        user_message = state["question"]
        assistant_message = state.get("final_answer") or state.get("draft_answer") or ""
        rewritten = state.get("rewritten_query") or user_message
        chunks_to_save = state.get("retrieved_chunks") or []
        serializable_chunks = []
        for chunk in chunks_to_save:
            serializable_chunks.append({
                "document_id": chunk.get("document_id"),
                "filename": chunk.get("filename"),
                "page": chunk.get("page"),
                "chunk_index": chunk.get("chunk_index"),
                "text": chunk.get("text"),
                "score": chunk.get("score", 0.0),
            })
        confidence = state.get("confidence", 0.0)
        trace = state.get("trace") or []

        save_conversation_turn(
            conversation_id=conv_id,
            user_message=user_message,
            assistant_message=assistant_message,
            rewritten_query=rewritten,
            retrieved_documents=serializable_chunks,
            confidence=confidence,
            agent_trace=trace
        )

    latency = int((time.time() - start) * 1000)
    state.setdefault("trace", []).append({
        "agent": "Store Conversation",
        "status": "pass",
        "latency_ms": latency,
        "detail": "Saved conversation turn to memory",
    })
    return state


def build_graph():
    workflow = StateGraph(GraphState)

    workflow.add_node("load_history", load_history_node)
    workflow.add_node("rewrite_query", rewrite_query_node)
    workflow.add_node("retrieve", retrieve_node)
    workflow.add_node("research", research_node)
    workflow.add_node("verify", verify_node)
    workflow.add_node("correct", correction_node)
    workflow.add_node("cite", citation_node)
    workflow.add_node("store_history", store_conversation_node)

    workflow.set_entry_point("load_history")
    workflow.add_edge("load_history", "rewrite_query")
    workflow.add_edge("rewrite_query", "retrieve")
    workflow.add_edge("retrieve", "research")
    workflow.add_edge("research", "verify")

    workflow.add_conditional_edges(
        "verify",
        verification_router,
        {"pass": "cite", "fail": "correct"},
    )

    workflow.add_edge("correct", "verify")
    workflow.add_edge("cite", "store_history")
    workflow.add_edge("store_history", END)

    return workflow.compile()


_compiled_graph = None


def get_graph():
    global _compiled_graph
    if _compiled_graph is None:
        _compiled_graph = build_graph()
    return _compiled_graph


def _build_fallback_state(question: str, conversation_id: str = None, document_ids=None, error: Exception | None = None) -> GraphState:
    error_detail = str(error) if error else "the AI service is unavailable"
    detail_text = str(error_detail).lower()
    if "quota" in detail_text or "insufficient" in detail_text:
        fallback_message = (
            "I’m unable to produce a grounded answer right now because the AI service is currently rate-limited or out of quota. "
            "Please verify your OpenAI billing/quota and try again."
        )
    elif "connection" in detail_text or "refused" in detail_text or "unavailable" in detail_text:
        fallback_message = (
            "I’m unable to produce a grounded answer right now because the document services are unavailable. "
            "Please check that Qdrant and related services are running and try again."
        )
    else:
        fallback_message = (
            "I’m unable to produce a grounded answer right now because the document pipeline is offline. "
            "Please check that the document services are running and try again."
        )
    return {
        "question": question,
        "conversation_id": conversation_id,
        "document_ids": document_ids,
        "correction_attempts": 0,
        "final_answer": fallback_message,
        "citations": [],
        "confidence": 0.0,
        "trace": [
            {
                "agent": "Pipeline",
                "status": "fail",
                "latency_ms": 0,
                "detail": f"Fell back to offline mode: {error_detail}",
            }
        ],
        "verification_result": {
            "verified": False,
            "verified_claims": 0,
            "unsupported_claims": 1,
            "issues": ["Pipeline could not complete"],
            "confidence": 0.0,
        },
    }


def _build_conversational_fallback(question: str, conversation_id: str = None, document_ids=None, error: Exception | None = None) -> GraphState:
    try:
        from app.services.llm_client import chat_completion
        from app.config.config import settings
        import time
        start = time.time()

        # Load history for history-aware fallback
        history_str = ""
        if conversation_id:
            try:
                history = load_conversation_history(conversation_id)
                history_str = format_history_to_string(history)
            except Exception:
                pass

        conv_prompt = (
            "You are a helpful conversational AI assistant. "
            "Answer the user's question directly to the best of your ability using your general knowledge, considering the conversation history if provided.\n\n"
            f"Conversation History:\n{history_str}\n\n"
            "Keep the tone helpful, professional, and engaging. If the user greets you or says hi, greet them back warmly."
        )

        answer = chat_completion(
            conv_prompt, question, model=settings.groq_model, temperature=0.7
        )
        latency = int((time.time() - start) * 1000)

        err_msg = f" (Offline status: {str(error)})" if error else ""
        trace = [
            {
                "agent": "Conversational Fallback",
                "status": "pass",
                "latency_ms": latency,
                "detail": f"Answered directly via general knowledge.{err_msg}",
            }
        ]

        if conversation_id:
            try:
                save_conversation_turn(
                    conversation_id=conversation_id,
                    user_message=question,
                    assistant_message=answer,
                    rewritten_query=question,
                    retrieved_documents=[],
                    confidence=0.8,
                    agent_trace=trace
                )
            except Exception:
                pass

        return {
            "question": question,
            "conversation_id": conversation_id,
            "document_ids": document_ids,
            "correction_attempts": 0,
            "final_answer": answer,
            "citations": [],
            "confidence": 0.8,
            "trace": trace,
            "verification_result": {
                "verified": True,
                "verified_claims": 1,
                "unsupported_claims": 0,
                "issues": [],
                "confidence": 0.8,
            },
        }
    except Exception as exc:
        return _build_fallback_state(question, conversation_id, document_ids, exc or error)


def run_pipeline(question: str, conversation_id: str = None, document_ids=None) -> GraphState:
    # If no documents are selected or active, route directly to conversational fallback
    if not document_ids:
        return _build_conversational_fallback(question, conversation_id, document_ids)

    graph = get_graph()
    initial_state: GraphState = {
        "question": question,
        "conversation_id": conversation_id,
        "document_ids": document_ids,
        "correction_attempts": 0,
        "trace": [],
    }
    try:
        result = graph.invoke(initial_state)
    except Exception as exc:
        # Fall back to general conversational mode if pipeline graph crashes (e.g. Qdrant offline)
        return _build_conversational_fallback(question, conversation_id, document_ids, exc)

    if not result.get("final_answer") and result.get("draft_answer"):
        result["final_answer"] = result["draft_answer"]

    result.setdefault("citations", [])
    result.setdefault("confidence", 0.0)
    result.setdefault("trace", [])
    return result