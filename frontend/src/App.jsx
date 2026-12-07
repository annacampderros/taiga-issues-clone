import { useState } from 'react'
import { RouterProvider, Link } from 'react-router-dom'
import { router } from './router'

function App() {
  const users = [
    { id: 1, name: "Aïda", apiKey: "ebee8a953293221aae0693028f6bd5daa66f60c09ff312e6" },
    { id: 2, name: "Jordi", apiKey: "511a991758bb121d3199e958dc0c71b3f9cf0e0653c28ee6" },
    { id: 3, name: "Anna", apiKey: "30b30b1341b04c32ac35262c9ee86754fcd7858eb499688b" },
    { id: 4, name: "Laura", apiKey: "a5d21dcc342f9ba66cf4dd912347bff4777cf2b90481a544" },
    { id: 5, name: "Quim", apiKey: "13e9fee712a82d978baf18feeb8d35b59bd003f4ff276cab" }
  ];

  const [selectedUser, setSelectedUser] = useState(() => {
      const savedKey = localStorage.getItem('api_key');
      const foundUser = users.find(u => u.apiKey === savedKey);
      return foundUser || null; // Si no el troba, comença sense usuari
    });

  const [refreshKey, setRefreshKey] = useState(0);

  const handleUserChange = (event) => {
    const valor = event.target.value;
    if (!valor) return;

    const user = users.find(u => u.id === parseInt(event.target.value));
    setSelectedUser(user);
    localStorage.setItem('api_key', user.apiKey);
    console.log("Active API Key:", user.apiKey);

    window.location.reload();
  };

  const tancarSessio = () => {
      localStorage.removeItem('api_key');
      setSelectedUser(null);
    };

  const currentPath = window.location.pathname;

  const getNavStyle = (path) => {
      const isActive = path === '/issues' ? currentPath.startsWith('/issues') : currentPath === path;

      return {
        padding: '8px 16px',
        borderRadius: '6px',
        fontWeight: 'bold',
        textDecoration: 'none',
        fontSize: '14px',
        transition: 'all 0.2s ease',
        backgroundColor: isActive ? '#008aa8' : 'transparent',
        color: isActive ? '#ffffff' : '#008aa8',
        border: isActive ? '1px solid #008aa8' : '1px solid transparent'
      };
    };

  return (
    <div
      style={{
        padding: '20px',
        fontFamily: 'Arial, sans-serif',
        backgroundColor: 'white',
        minHeight: '100vh'
      }}
    >
      <header style={{ borderBottom: '1px solid #ccc', paddingBottom: '10px', marginBottom: '20px' }}>
        <h1 style={{color: '#008aa8'}}>Taiga Issues - ASW</h1>

        <div>
          <label>Active user: </label>
          <select onChange={handleUserChange} value={selectedUser ? selectedUser.id : ""}>
            <option value="" disabled>-- Select a user --</option>
            {users.map(u => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
        </div>

        {selectedUser && (
           <button onClick={tancarSessio} style={{ padding: '5px 10px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Log out</button>
        )}
      </header>

      <main>
        {selectedUser ? (
                <>
                <main>
                    <h2 style={{color: '#008aa8', padding: '15px'}}>Welcome, {selectedUser.name}!</h2>

                    <nav style={{ marginBottom: '20px', display: 'flex', gap: '10px', backgroundColor: '#f1f5f9', padding: '8px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                          <a href="/issues" style={getNavStyle('/issues')}>
                                            Issues list
                                          </a>
                                          <a href="/profile" style={getNavStyle('/profile')}>
                                            Profile
                                          </a>
                                          <a href="/settings" style={getNavStyle('/settings')}>
                                            Settings
                                          </a>
                                        </nav>
                    <RouterProvider router={router} />
                </main>




                </>
              ) : (
                <div style={{ padding: '40px', textAlign: 'center' }}>
                  <h3>There is no active session</h3>
                  <p>Please select a user from the drop-down above to get started.</p>
                </div>
              )}
      </main>
    </div>
  )
}

export default App