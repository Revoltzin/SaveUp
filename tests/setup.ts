import "./loadTestEnv";
import { afterAll, beforeAll, beforeEach } from "vitest";
import prisma from "../src/lib/prisma";
import server from "./server";
import { mockEmails, mockLeakedPasswords } from "./helpers";

beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
});

beforeEach(async () => {
    mockLeakedPasswords([]);
    mockEmails();
    await prisma.contribution.deleteMany();
    await prisma.transaction.deleteMany();
    await prisma.budget.deleteMany();
    await prisma.savingsGoal.deleteMany();
    await prisma.category.deleteMany();
    await prisma.user.deleteMany();
    await prisma.pendingRegistration.deleteMany();
});

afterAll(async () => {
    server.close();
    await prisma.$disconnect();
});
