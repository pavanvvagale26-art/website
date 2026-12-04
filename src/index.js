import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min';
import { GoogleOAuthProvider } from "@react-oauth/google";

const rawGoogleClientId = (process.env.REACT_APP_GOOGLE_CLIENT_ID || "").trim();
const GOOGLE_CLIENT_ID = rawGoogleClientId.endsWith(".apps.googleusercontent.com")
  ? rawGoogleClientId
  : "1066454000389-g3cebkin8v991n2p0hnn1cr7djaal1c5.apps.googleusercontent.com";

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <App />
    </GoogleOAuthProvider>
  </React.StrictMode>
);
