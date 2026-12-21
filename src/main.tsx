import React from "react";
import { createRoot } from "react-dom/client";
import { FeedbackPage } from "./FeedbackPage";
import { HomePage } from "./HomePage";
import "./styles.css";

const match = window.location.pathname.match(/^\/feedback\/([a-z0-9][a-z0-9-]{1,62}[a-z0-9])\/?$/i);
const app = match ? <FeedbackPage slug={match[1].toLowerCase()} /> : <HomePage />;

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>{app}</React.StrictMode>
);
