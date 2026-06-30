export function jsonError(message: string, status: number): Response {
	return Response.json({ error: message }, { status });
}

export function getInstanceIdFromPath(url: URL): string | undefined {
	return url.pathname.split("/").pop();
}

export function getStatusStub(env: Env, instanceId: string) {
	const doId = env.WORKFLOW_STATUS.idFromName(instanceId);
	return env.WORKFLOW_STATUS.get(doId);
}
