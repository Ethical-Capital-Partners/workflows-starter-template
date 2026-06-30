import { env, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";

function createWorkflowStatusStub() {
	const instanceId = crypto.randomUUID();
	const doId = env.WORKFLOW_STATUS.idFromName(instanceId);

	return env.WORKFLOW_STATUS.get(doId);
}

describe("WorkflowStatusDO", () => {
	it("returns 400 when fetch is called without a websocket upgrade header", async () => {
		const stub = createWorkflowStatusStub();

		const response = await stub.fetch("https://example.com/");

		expect(response.status).toBe(400);
		expect(await response.text()).toBe("Expected WebSocket");
	});

	it("returns a websocket response when fetch is called with an upgrade header", async () => {
		const stub = createWorkflowStatusStub();

		const response = await stub.fetch("https://example.com/", {
			headers: { Upgrade: "websocket" },
		});

		expect(response.status).toBe(101);
		expect(response.webSocket).toBeTruthy();
	});

	it("persists the current step and step status when a step starts running", async () => {
		const stub = createWorkflowStatusStub();

		await stub.updateStep("process data", "running");

		const state = await runInDurableObject(stub, async (_, durableObjectState) => {
			return {
				currentStep: await durableObjectState.storage.get<string | null>("currentStep"),
				stepStatuses: await durableObjectState.storage.get<Record<string, string>>("stepStatuses"),
			};
		});

		expect(state.currentStep).toBe("process data");
		expect(state.stepStatuses?.["process data"]).toBe("running");
	});

	it("marks the workflow as completed after all steps complete", async () => {
		const stub = createWorkflowStatusStub();

		await stub.updateStep("process data", "completed");
		await stub.updateStep("wait 2 seconds", "completed");
		await stub.updateStep("wait for approval", "completed");
		await stub.updateStep("final", "completed");

		const state = await runInDurableObject(stub, async (_, durableObjectState) => {
			return {
				currentStep: await durableObjectState.storage.get<string | null>("currentStep"),
				workflowStatus: await durableObjectState.storage.get<"running" | "completed" | "error">("workflowStatus"),
			};
		});

		expect(state.workflowStatus).toBe("completed");
		expect(state.currentStep).toBeNull();
	});

	it("sets the current step for waiting status updates", async () => {
		const stub = createWorkflowStatusStub();

		await stub.updateStep("wait for approval", "waiting");

		const currentStep = await runInDurableObject(stub, async (_, durableObjectState) => {
			return durableObjectState.storage.get<string | null>("currentStep");
		});

		expect(currentStep).toBe("wait for approval");
	});
});
