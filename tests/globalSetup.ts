import "./loadTestEnv";
import { execSync } from "node:child_process";

export default function setup() {
    execSync("npx prisma migrate deploy", {
        env: process.env,
        stdio: "inherit",
    });
}
