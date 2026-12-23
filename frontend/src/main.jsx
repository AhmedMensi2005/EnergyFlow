import "./styles/variables.css";
import "./index.css";
import React from "react";
import ReactDOM from "react-dom/client";

import { BrowserRouter } from "react-router-dom";

import App from "./App";

// Keep this last: it adapts the styles above to tablets and phones.
import "./styles/responsive.css";

ReactDOM.createRoot(
  document.getElementById("root")
).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
);