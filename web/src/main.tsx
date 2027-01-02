import "@fontsource/libre-caslon-display/400.css";
import "@fontsource-variable/hanken-grotesk";
import "./index.css";

import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";

import { createQueryClient } from "./lib/queryClient";
import { applyTheme, readTheme } from "./lib/theme";
import { Budgets } from "./pages/Budgets";
import { CancelSummary } from "./pages/CancelSummary";
import { ConfirmEmail } from "./pages/ConfirmEmail";
import { Dashboard } from "./pages/Dashboard";
import { ForgotPassword } from "./pages/ForgotPassword";
import { GoalDetail } from "./pages/GoalDetail";
import { NotFound } from "./pages/NotFound";
import { Profile } from "./pages/Profile";
import { ResetPassword } from "./pages/ResetPassword";
import { SignIn } from "./pages/SignIn";
import { SignUp } from "./pages/SignUp";
import { Transactions } from "./pages/Transactions";
import { Welcome } from "./pages/Welcome";

// Antes de desenhar, para a tela não piscar na cor padrão.
applyTheme(readTheme());

const router = createBrowserRouter([
    { path: "/", element: <Welcome /> },
    { path: "/entrar", element: <SignIn /> },
    { path: "/cadastro", element: <SignUp /> },
    { path: "/confirmar", element: <ConfirmEmail /> },
    { path: "/esqueci-senha", element: <ForgotPassword /> },
    { path: "/nova-senha", element: <ResetPassword /> },
    { path: "/cancelar-resumo", element: <CancelSummary /> },
    { path: "/inicio", element: <Dashboard /> },
    { path: "/metas/:id", element: <GoalDetail /> },
    { path: "/movimentacoes", element: <Transactions /> },
    { path: "/orcamentos", element: <Budgets /> },
    { path: "/perfil", element: <Profile /> },
    { path: "*", element: <NotFound /> },
]);

const queryClient = createQueryClient(() => router.navigate("/entrar", { replace: true }));

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <RouterProvider router={router} />
        </QueryClientProvider>
    </StrictMode>,
);
