// Private deployment placeholder for secret configuration.
// No routes, product data, upload endpoints, or secret values exposed.
export default {
  async fetch() {
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }
    });
  }
};
