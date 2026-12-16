// Compare the built node with an operator-supplied copy of the public schema.
// No credentials, account changes or live collection.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resourceOperations } = require('../dist/nodes/Vexqo/resources');
const spec = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const billing = new Set(['/account/checkout', '/account/payments/sync', '/account/portal']);
const mapped = new Map();
const route = (s) => s.replace(/^=/, '').replace(/\{\{.*?\}\}|\{[^}]+\}/g, ':id');
for (const op of Object.values(resourceOperations).flat()) {
	const key = (op.method || 'GET') + ' ' + route(op.url);
	const names = mapped.get(key) || new Set();
	if (op.include) names.add('include');
	for (const field of (op.fields || []).flatMap((f) =>
		f.type === 'collection' ? f.options : [f],
	)) {
		const send = field.routing?.send;
		if (send) names.add(send.property);
	}
	mapped.set(key, names);
}
for (const [path, methods] of Object.entries(spec.paths)) {
	if (billing.has(path)) continue;
	for (const [method, definition] of Object.entries(methods)) {
		const key = method.toUpperCase() + ' ' + route(path);
		const seen = mapped.get(key);
		assert.ok(seen, 'Missing ' + key);
		const query = (definition.parameters || []).filter((p) => p.in === 'query').map((p) => p.name);
		const ref = definition.requestBody?.content['application/json'].schema.$ref;
		const body = ref ? Object.keys(spec.components.schemas[ref.split('/').pop()].properties) : [];
		assert.deepEqual([...seen].sort(), [...query, ...body].sort(), key);
		mapped.delete(key);
	}
}
assert.deepEqual([...mapped.keys()], []);
console.log('PASS public data, account and health routes and parameter names against OpenAPI');
