import { SELF } from "cloudflare:test";
import { describe, it, expect } from "vitest";

/**
 * Integration tests for the main Worker fetch handler (worker/index.ts).
 *
 * These exercise the HTTP routing, input validation, and error handling of the
 * API surface by driving requests through the deployed Worker via `SELF.fetch`.
 */
describe("Worker fetch handler", () => {
	it("returns 404 JSON for unknown routes", async () => {
		const response = await SELF.fetch("https://example.com/does-not-exist");

		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({ error: "Not Found" });
	});

	it("starts a workflow instance on POST /api/workflow/start", async () => {
		const response = await SELF.fetch("https://example.com/api/workflow/start", {
			method: "POST",
		});

		expect(response.status).toBe(200);
		const body = (await response.json()) as {
			instanceId: string;
			message: string;
		};
		expect(typeof body.instanceId).toBe("string");
		expect(body.instanceId.length).toBeGreaterThan(0);
		expect(body.message).toBe("Workflow started successfully");
	});

	it("does not start a workflow on GET /api/workflow/start", async () => {
		// The start route only matches POST, so a GET falls through to 404.
		const response = await SELF.fetch("https://example.com/api/workflow/start");

		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({ error: "Not Found" });
	});

	it("returns 400 when status is requested without an instance id", async () => {
		const response = await SELF.fetch(
			"https://example.com/api/workflow/status/",
		);

		expect(response.status).toBe(400);
		expect(await response.json()).toEqual({ error: "Instance ID required" });
	});

	it("returns the status of a started workflow instance", async () => {
		const startResponse = await SELF.fetch(
			"https://example.com/api/workflow/start",
			{ method: "POST" },
		);
		const { instanceId } = (await startResponse.json()) as {
			instanceId: string;
		};

		const response = await SELF.fetch(
			`https://example.com/api/workflow/status/${instanceId}`,
		);

		expect(response.status).toBe(200);
		const status = (await response.json()) as { status: string };
		expect(typeof status.status).toBe("string");
	});

	it("returns 400 when sending an event without an instance id", async () => {
		const response = await SELF.fetch(
			"https://example.com/api/workflow/event/",
			{
				method: "POST",
				body: JSON.stringify({ approved: true }),
			},
		);

		expect(response.status).toBe(400);
		expect(await response.json()).toEqual({ error: "Instance ID required" });
	});

	it("sends an approval event to a started workflow instance", async () => {
		const startResponse = await SELF.fetch(
			"https://example.com/api/workflow/start",
			{ method: "POST" },
		);
		const { instanceId } = (await startResponse.json()) as {
			instanceId: string;
		};

		const response = await SELF.fetch(
			`https://example.com/api/workflow/event/${instanceId}`,
			{
				method: "POST",
				body: JSON.stringify({ approved: true, comment: "looks good" }),
			},
		);

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			success: true,
			message: "Event sent successfully",
		});
	});

	it("returns 400 for a WebSocket route missing the instanceId query param", async () => {
		const response = await SELF.fetch("https://example.com/ws");

		expect(response.status).toBe(400);
		expect(await response.text()).toBe("instanceId query parameter required");
	});

	it("returns 426 for a WebSocket route without an Upgrade header", async () => {
		const response = await SELF.fetch(
			"https://example.com/ws?instanceId=test-instance",
		);

		expect(response.status).toBe(426);
		expect(await response.text()).toBe("Expected Upgrade: websocket");
	});

	it("establishes a WebSocket connection when upgrade is requested", async () => {
		const response = await SELF.fetch(
			"https://example.com/ws?instanceId=test-instance",
			{ headers: { Upgrade: "websocket" } },
		);

		expect(response.status).toBe(101);
		expect(response.webSocket).toBeTruthy();
	});
});
