module.exports = {
    "env": {
        "node": true,
        "es2021": true,
        "jest": true,
        "browser": true
    },
    "extends": [
        "eslint:recommended",
        "prettier"
    ],
    "parserOptions": {
        "ecmaVersion": "latest",
        "sourceType": "module"
    },
    "rules": {
        "no-console": ["warn", { "allow": ["warn", "error", "info"] }],
        "no-unused-vars": ["error", { "argsIgnorePattern": "^_" }],
        "prefer-const": "error",
        "no-var": "error",
        "eqeqeq": "error",
        "no-multiple-empty-lines": ["error", { "max": 1 }],
        "quotes": ["error", "single", { "avoidEscape": true }],
        "semi": ["error", "always"]
    }
}