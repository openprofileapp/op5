module.exports = {
  apps: [
    {
      name: "a-main",
      script: "./src/backend/main/server.ts",
      interpreter: "node",
      node_args: "--import tsx",
      autorestart: true,
      watch: [
        "./app.config.ts",
        "./src/backend",
        "./src/_common"
      ],
      ignore_watch: [
        "**/*.tsx"
      ],
      env: {
        NODE_OPTIONS: "--no-warnings",
        FORCE_COLOR: "1"
      }
    },
    {
      name: "b-discord_client",
      script: "./src/integrations/discord/client.ts",
      interpreter: "node",
      node_args: "--import tsx",
      autorestart: true,
      watch: [
        "./app.config.ts",
        "./src/integrations/discord",
        "./src/_common"
      ],
      ignore_watch: [
        "**/*.tsx"
      ],
      env: {
        NODE_OPTIONS: "--no-warnings",
        FORCE_COLOR: "1"
      }
    }
  ]
};
