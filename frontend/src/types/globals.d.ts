declare module 'react-dom/client' {
  export * from 'react-dom';
}

declare module './App' {
  import { FC } from 'react';
  const App: FC;
  export default App;
}
