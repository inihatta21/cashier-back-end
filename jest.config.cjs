module.exports = {
    testEnvironment: "node",
    transform: {
        "^.+\\.(js|mjs)$": "babel-jest"
    },
    transformIgnorePatterns: [
        "/node_modules/(?!(@prisma|@ark|@standard-schema|@noble|arkregex|arktype|fdir|package-manager-detector|pathe|pg-connection-string|pg-cursor|temporal-spec|tinyglobby|uniku)/)"
    ],
    testMatch: ["**/test/**/*.test.js", "**/__tests__/**/*.test.js"],
    verbose: true
};
