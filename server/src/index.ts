import { createApp } from "./app";
import { DrizzleRepository } from "./drizzleRepository";

const port = Number(process.env.API_PORT ?? 4000);
const app = createApp(new DrizzleRepository());

app.listen(port, () => {
  console.log(`Quote API listening on http://localhost:${port}`);
});
