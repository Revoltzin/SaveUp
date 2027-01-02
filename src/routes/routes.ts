import { Router } from "express";
import authRoutes from "./auth.routes";
import userRoutes from "./user.routes";
import summaryRoutes from "./summary.routes";
import savingsGoalRoutes from "./savingsGoal.routes";
import categoryRoutes from "./category.routes";
import transactionRoutes from "./transaction.routes";
import budgetRoutes from "./budget.routes";
import streakRoutes from "./streak.routes";
import mcpRoutes from "./mcp.routes";
import agentRoutes from "./agent.routes";

const routes = Router();

routes.use("/auth", authRoutes);
routes.use(userRoutes);
routes.use("/summary", summaryRoutes);
routes.use("/goals", savingsGoalRoutes);
routes.use("/categories", categoryRoutes);
routes.use("/transactions", transactionRoutes);
routes.use("/budgets", budgetRoutes);
routes.use("/streak", streakRoutes);
routes.use("/mcp", mcpRoutes);
routes.use("/agent", agentRoutes);

export default routes;
