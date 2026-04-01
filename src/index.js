import React from "react";
import { createRoot } from "react-dom/client";
import { Main } from "./Main";
import "./index.css";
import "./i18n";

const rootElement = document.createElement("div");
rootElement.id = "root";
document.body.appendChild(rootElement);

const root = createRoot(rootElement);
root.render(<Main />);
