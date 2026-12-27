const { betterAuth } = require("better-auth");
const { createAuthMiddleware } = require("better-auth/api");
const Database = require("better-sqlite3");
const path = require("path");
require("dotenv").config();

function parseOrigins(value) {
    return (value || "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
}

const trustedOrigins = [
    ...new Set(
        [
            process.env.BETTER_AUTH_URL,
            "http://localhost:8000",
            "http://127.0.0.1:8000",
            "https://localhost:8000",
            "https://*.trycloudflare.com",
            ...parseOrigins(process.env.BETTER_AUTH_TRUSTED_ORIGINS),
        ].filter(Boolean),
    ),
];

const auth = betterAuth({
    database: new Database(path.join(__dirname, "accounts.db")),
    emailAndPassword: { enabled: true },
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    trustedOrigins,
    hooks: {
        before: createAuthMiddleware(async (ctx) => {
            if (ctx.path === "/sign-in/email" || ctx.path === "/sign-up/email") {
                console.log(
                    `[auth] ${ctx.path} email=${JSON.stringify(ctx.body?.email)} name=${JSON.stringify(ctx.body?.name)}`,
                );
            }
        }),
    },
    user: {
        additionalFields: {
            role: {
                type: "string",
                required: false,
                defaultValue: "user",
                input: false,
            },
        },
    },
});

module.exports = { auth }