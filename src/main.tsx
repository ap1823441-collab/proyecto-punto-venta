import React from "react";
import { createRoot } from "react-dom/client";
import { FeedbackPage } from "./FeedbackPage";
import { HomePage } from "./HomePage";
import { StaffPage } from "./StaffPage";
import "./styles.css";

const feedbackMatch = window.location.pathname.match(/^\/feedback\/([a-z0-9][a-z0-9-]{1,62}[a-z0-9])\/?$/i);
const route = window.location.pathname.replace(/\/$/, "") || "/";
const app = feedbackMatch
  ? <FeedbackPage slug={feedbackMatch[1].toLowerCase()} />
  : route === "/app"
    ? <StaffPage />
    : <HomePage />;

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>{app}</React.StrictMode>
);
