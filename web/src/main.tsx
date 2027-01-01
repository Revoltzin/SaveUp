import "@fontsource/libre-caslon-display/400.css";
import "@fontsource-variable/hanken-grotesk";
import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";

import { Home } from "./pages/Home";
import { SignIn } from "./pages/SignIn";
import { SignUp } from "./pages/SignUp";
import { Welcome } from "./pages/Welcome";

const router = createBrowserRouter([
    { path: "/", element: <Welcome /> },
    { path: "/entrar", element: <SignIn /> },
    { path: "/cadastro", element: <SignUp /> },
    { path: "/inicio", element: <Home /> },
    { path: "*", element: <Navigate to="/" replace /> },
]);

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <RouterProvider router={router} />
    </StrictMode>,
);
