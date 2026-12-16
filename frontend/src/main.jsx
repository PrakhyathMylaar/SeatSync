import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

// StrictMode is intentionally omitted in this small demo so development
// effects do not make duplicate initial API requests during the live demo.
ReactDOM.createRoot(document.getElementById("root")).render(<App />);
