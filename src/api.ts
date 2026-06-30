export async function startWorkflow(): Promise<{ instanceId: string }> {
	const response = await fetch("/api/workflow/start", {
		method: "POST",
	});

	if (!response.ok) {
		throw new Error("Failed to start workflow");
	}

	return (await response.json()) as { instanceId: string };
}

export async function sendApprovalEvent(instanceId: string, approved: boolean): Promise<void> {
	await fetch(`/api/workflow/event/${instanceId}`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			approved,
			comment: approved ? "Approved via UI" : "Rejected via UI",
		}),
	});
}
