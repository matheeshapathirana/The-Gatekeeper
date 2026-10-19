import { useEffect, useState } from 'react';

type ApiStatus = 'checking' | 'online' | 'offline';

function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking');

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/health', { signal: controller.signal })
      .then((res) => setApiStatus(res.ok ? 'online' : 'offline'))
      .catch(() => {
        if (!controller.signal.aborted) setApiStatus('offline');
      });

    return () => controller.abort();
  }, []);

  return (
    <main>
      <h1>The Gatekeeper</h1>
      <p>Ravenmoor cyber-safety desk. The game is under construction.</p>
      <p>
        API status: <strong>{apiStatus}</strong>
      </p>
    </main>
  );
}

export default App;
