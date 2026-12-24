import { readFileSync } from "node:fs";
import path from "node:path";
import "dotenv/config";
import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { logger } from "./logging.js";

const schemaJsonPath = path.resolve(process.cwd(), "prisma/schema.json");
const schemaJson = JSON.parse(readFileSync(schemaJsonPath, "utf8"));

export const contract = contractFromJson(schemaJson);

const queryLoggerMiddleware = {
    name: "winston-query-logger",
    familyId: "sql",
    async beforeEncode(plan) {
        logger.info({
            message: "Prisma SQL Query",
            sql: plan.sql
        });
    }
};

export const db = postgres({
    contract,
    url: process.env.DATABASE_URL,
    log: {
        info: (event) => logger.info(event),
        warn: (event) => logger.warn(event),
        error: (event) => logger.error(event),
        debug: (event) => logger.debug(event)
    },
    middleware: [queryLoggerMiddleware]
});
