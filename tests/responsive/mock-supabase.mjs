import { createServer } from "node:http";

const server = createServer((request, response) => {
  response.setHeader("content-type", "application/json");
  if (request.url === "/health") {
    response.end(JSON.stringify({ ready: true }));
    return;
  }
  if (request.url?.startsWith("/rest/v1/promotion_banner")) {
    response.end(JSON.stringify({ id: true, promotion_id: null, message: null }));
    return;
  }
  response.statusCode = 404;
  response.end(JSON.stringify({ message: "Not part of responsive layout test" }));
});

server.listen(3101, "127.0.0.1");
