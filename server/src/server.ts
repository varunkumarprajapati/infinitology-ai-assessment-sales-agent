import { createApp } from "./app.ts";
import { createContainer } from "./container.ts";
import { env } from "./config/env.ts";

const container = await createContainer();
createApp(container.chatRouter, container.salesRecordsRouter).listen(env.PORT, () => {
  console.info(`http://localhost:${env.PORT}/health`);
});
