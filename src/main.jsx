import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import "./styles.css";
import mark from "./assets/rose.png";

const icon = document.createElement("link");
icon.rel = "icon";
icon.href = mark;
document.head.appendChild(icon);

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
