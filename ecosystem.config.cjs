module.exports = {
  apps: [
    {
      name: "a-main",
      script: "./dist/src/backend/main/server.js",
      interpreter: "node",
      autorestart: true,
      env: {
        NODE_OPTIONS: "--no-warnings",
        FORCE_COLOR: "1"
      }
    },
    {
      name: "b-discord_client",
      script: "./dist/src/integrations/discord/client.js",
      interpreter: "node",
      autorestart: true,
      env: {
        NODE_OPTIONS: "--no-warnings",
        FORCE_COLOR: "1"
      }
    }
  ]
};
