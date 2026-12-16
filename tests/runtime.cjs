// Runs the built node in real n8n with an isolated database and loopback API fixture.
// N8N_BINARY must point to an installed n8n 2.49.7 executable.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const binary = process.env.N8N_BINARY;
assert.ok(binary, 'Set N8N_BINARY to an installed n8n 2.49.7 executable');
const cases = [
	['Health', { resource: 'account', operation: 'health' }, 'GET', '/health', {}],
	[
		'Meta page',
		{
			resource: 'meta',
			operation: 'getPageAds',
			pageId: '123456789012',
			options: { adId: '111, 222', waitSeconds: 15, headless: false },
		},
		'GET',
		'/facebook/pages/123456789012/ads',
		{ ad_id: ['111', '222'], wait_seconds: '15', headless: 'false' },
	],
	[
		'Instagram reels',
		{
			resource: 'instagram',
			operation: 'getProfileReels',
			username: 'example',
			limit: 48,
			options: { cursor: 'q+/=', maxAge: 300, country: 'GB' },
		},
		'GET',
		'/instagram/profiles/example',
		{ include: 'reels', limit: '48', cursor: 'q+/=', max_age: '300', country: 'GB' },
	],
	[
		'Instagram comments',
		{
			resource: 'instagram',
			operation: 'getComments',
			target: 'Dg123',
			commentsLimit: 100,
			options: {},
		},
		'GET',
		'/instagram/posts',
		{ target: 'Dg123', include: 'comments', comments_limit: '100' },
	],
	[
		'Reddit search',
		{
			resource: 'reddit',
			operation: 'search',
			q: 'founder & CEO',
			sort: 'comments',
			limit: 25,
			options: { subreddit: 'SaaS' },
		},
		'GET',
		'/reddit/search',
		{ q: 'founder & CEO', sort: 'comments', limit: '25', subreddit: 'SaaS' },
	],
	[
		'Reddit feed',
		{
			resource: 'reddit',
			operation: 'getSubredditPosts',
			subreddit: 'SaaS',
			sort: 'new',
			limit: 100,
		},
		'GET',
		'/reddit/r/SaaS/posts',
		{ sort: 'new', limit: '100' },
	],
	[
		'Reddit thread',
		{ resource: 'reddit', operation: 'getPost', target: '1k0ni6s', sort: 'best', commentLimit: 0 },
		'GET',
		'/reddit/posts',
		{ target: '1k0ni6s', sort: 'best', comment_limit: '0' },
	],
	[
		'HN stories',
		{ resource: 'hackerNews', operation: 'getStories', feed: 'ask', page: 2, limit: 10 },
		'GET',
		'/hackernews/stories',
		{ feed: 'ask', page: '2', limit: '10' },
	],
	[
		'HN story',
		{ resource: 'hackerNews', operation: 'getStory', id: '12345678' },
		'GET',
		'/hackernews/story',
		{ id: '12345678' },
	],
	[
		'HN comments',
		{ resource: 'hackerNews', operation: 'getComments', id: '12345678', limit: 20 },
		'GET',
		'/hackernews/story/comments',
		{ id: '12345678', limit: '20' },
	],
	[
		'HN profile',
		{ resource: 'hackerNews', operation: 'getProfile', username: 'pg' },
		'GET',
		'/hackernews/profile',
		{ username: 'pg' },
	],
	[
		'HN search',
		{ resource: 'hackerNews', operation: 'search', q: 'Vexqo', page: 50, limit: 100 },
		'GET',
		'/hackernews/search',
		{ q: 'Vexqo', page: '50', limit: '100' },
	],
	[
		'PH launches',
		{ resource: 'productHunt', operation: 'getLaunches', limit: 10 },
		'GET',
		'/producthunt/launches',
		{ limit: '10' },
	],
	[
		'PH leaderboard',
		{
			resource: 'productHunt',
			operation: 'getLeaderboard',
			period: 'weekly',
			limit: 50,
			options: { date: '2026-12-10' },
		},
		'GET',
		'/producthunt/leaderboard',
		{ period: 'weekly', limit: '50', date: '2026-12-10' },
	],
	[
		'PH product',
		{ resource: 'productHunt', operation: 'getProduct', target: 'clipjack' },
		'GET',
		'/producthunt/product',
		{ target: 'clipjack' },
	],
	[
		'PH comments',
		{ resource: 'productHunt', operation: 'getComments', target: 'clipjack', limit: 30 },
		'GET',
		'/producthunt/product/comments',
		{ target: 'clipjack', limit: '30' },
	],
	[
		'PH topic',
		{ resource: 'productHunt', operation: 'getTopic', topic: 'developer-tools', limit: 15 },
		'GET',
		'/producthunt/topic',
		{ topic: 'developer-tools', limit: '15' },
	],
	[
		'Trends',
		{
			resource: 'googleTrends',
			operation: 'search',
			q: 'n8n,Make',
			options: {
				geo: 'DE',
				date: 'today 3-m',
				category: 0,
				property: 'youtube',
				tz: -120,
				hl: 'de-DE',
				include: 'interest_over_time,related_topics',
			},
		},
		'GET',
		'/google-trends/search',
		{
			q: 'n8n,Make',
			geo: 'DE',
			date: 'today 3-m',
			category: '0',
			property: 'youtube',
			tz: '-120',
			hl: 'de-DE',
			include: 'interest_over_time,related_topics',
		},
	],
	[
		'Perplexity',
		{
			resource: 'perplexity',
			operation: 'search',
			q: 'What is n8n?',
			mode: 'pro',
			options: { country: 'gb', language: 'en-GB', timezone: 'Europe/London' },
		},
		'GET',
		'/perplexity/search',
		{ q: 'What is n8n?', mode: 'pro', country: 'gb', language: 'en-GB', timezone: 'Europe/London' },
	],
	[
		'Shop search',
		{
			resource: 'tiktokShop',
			operation: 'search',
			q: 'jersey',
			limit: 15,
			options: { country: 'us', maxAge: 60 },
		},
		'GET',
		'/tiktok/shop/search',
		{ q: 'jersey', limit: '15', country: 'us', max_age: '60' },
	],
	[
		'Shop product',
		{
			resource: 'tiktokShop',
			operation: 'getProduct',
			target: 'https://shop.tiktok.com/us/pdp/example/1732392553475772776',
			options: { maxAge: 0 },
		},
		'GET',
		'/tiktok/shop/products',
		{ target: 'https://shop.tiktok.com/us/pdp/example/1732392553475772776', max_age: '0' },
	],
	['Account', { resource: 'account', operation: 'get' }, 'GET', '/account', {}],
	[
		'Ebay search',
		{
			resource: 'ebay',
			operation: 'search',
			q: 'cámara & lens',
			page: 2,
			perPage: 60,
			options: { sort: 'newly_listed', maxPrice: 150, buyingFormat: 'buy_it_now', country: 'DE' },
		},
		'GET',
		'/ebay/search',
		{
			q: 'cámara & lens',
			page: '2',
			per_page: '60',
			sort: 'newly_listed',
			max_price: '150',
			buying_format: 'buy_it_now',
			country: 'DE',
		},
	],
	[
		'Ebay listing',
		{
			resource: 'ebay',
			operation: 'getListing',
			listingId: '123456789012',
			options: { mode: 'auto', includeHtml: false, headless: true },
		},
		'GET',
		'/ebay/listings/123456789012',
		{ mode: 'auto', include_html: 'false', headless: 'true' },
	],
	[
		'Meta keyword',
		{
			resource: 'meta',
			operation: 'search',
			searchBy: 'keyword',
			q: 'trail shoes',
			country: 'DE',
			limit: 10,
			view: 'compact',
			options: { includeAdDetails: true, cursor: 'opaque+/=cursor', startDate: '2026-11-01' },
		},
		'GET',
		'/facebook/ads',
		{
			q: 'trail shoes',
			country: 'DE',
			limit: '10',
			view: 'compact',
			include_ad_details: 'true',
			cursor: 'opaque+/=cursor',
			start_date: '2026-11-01',
		},
	],
	[
		'Meta advertiser',
		{
			resource: 'meta',
			operation: 'search',
			searchBy: 'advertiser',
			pageId: '123456789012',
			q: 'MUST_NOT_SEND',
			country: 'ALL',
			limit: 30,
			view: 'compact',
			options: {},
		},
		'GET',
		'/facebook/ads',
		{ page_id: '123456789012', country: 'ALL', limit: '30', view: 'compact' },
	],
	[
		'Meta ad',
		{
			resource: 'meta',
			operation: 'getAd',
			adId: '987654321012',
			view: 'raw',
			options: { includeCreativeAssets: true, headless: false },
		},
		'GET',
		'/facebook/ads/987654321012',
		{ view: 'raw', include_creative_assets: 'true', headless: 'false' },
	],
	[
		'TikTok post',
		{
			resource: 'tiktok',
			operation: 'getPost',
			target: 'https://www.tiktok.com/@example/video/1234567890',
			options: { maxAge: 120 },
		},
		'GET',
		'/tiktok/posts',
		{ target: 'https://www.tiktok.com/@example/video/1234567890', max_age: '120' },
	],
	[
		'TikTok profile',
		{ resource: 'tiktok', operation: 'getProfile', username: 'example', options: {} },
		'GET',
		'/tiktok/profiles/example',
		{},
	],
	[
		'Instagram post',
		{
			resource: 'instagram',
			operation: 'getPost',
			target: 'https://www.instagram.com/p/EXAMPLE/',
			options: {},
		},
		'GET',
		'/instagram/posts',
		{ target: 'https://www.instagram.com/p/EXAMPLE/' },
	],
	[
		'Instagram profile',
		{
			resource: 'instagram',
			operation: 'getProfile',
			username: 'example.name',
			options: { country: 'US' },
		},
		'GET',
		'/instagram/profiles/example.name',
		{ country: 'US' },
	],
	[
		'Instagram posts',
		{
			resource: 'instagram',
			operation: 'getProfilePosts',
			username: 'example',
			limit: 5,
			options: {},
		},
		'GET',
		'/instagram/profiles/example',
		{ include: 'posts', limit: '5' },
	],
	[
		'Shopify',
		{
			resource: 'shopify',
			operation: 'getProduct',
			productUrl: 'https://store.example/en/products/shirt?variant=123',
		},
		'POST',
		'/shopify',
		{},
		{ url: 'https://store.example/en/products/shirt?variant=123' },
	],
	[
		'Research',
		{
			resource: 'research',
			operation: 'research',
			productUrl: 'https://store.example/products/shirt',
			country: 'FR',
			limit: 5,
		},
		'POST',
		'/research',
		{},
		{ url: 'https://store.example/products/shirt', country: 'FR', limit: 5 },
	],
];

(async () => {
	const runDir = await fs.mkdtemp(path.join(os.tmpdir(), 'vexqo-node-runtime-'));
	const captured = [];
	const server = http.createServer(async (req, res) => {
		let data = '';
		for await (const chunk of req) data += chunk;
		const url = new URL(req.url, 'http://fixture');
		const call = {
			method: req.method,
			path: url.pathname,
			query: Object.fromEntries(
				[...url.searchParams.keys()].map((k) => [
					k,
					url.searchParams.getAll(k).length === 1
						? url.searchParams.get(k)
						: url.searchParams.getAll(k),
				]),
			),
			body: data ? JSON.parse(data) : {},
			auth: req.headers['x-api-key'],
		};
		captured.push(call);
		if (url.searchParams.get('q') === 'http401' || url.searchParams.get('q') === 'http429') {
			res.writeHead(url.searchParams.get('q') === 'http401' ? 401 : 429, {
				'content-type': 'application/json',
				'retry-after': '10',
			});
			return res.end(JSON.stringify({ error: 'fixture HTTP failure' }));
		}
		res.writeHead(200, { 'content-type': 'application/json' });
		if (url.searchParams.get('target') === 'noComments')
			return res.end(JSON.stringify({ post: {}, parts: { comments: 'unavailable' } }));
		res.end(
			JSON.stringify({
				fixture: true,
				items: [{ id: 'one' }, { id: 'two' }],
				products: [{ id: 'one' }, { id: 'two' }],
				comments: { comments: [{ id: 'one' }, { id: 'two' }] },
				source: { name: 'fixture' },
				collection: { partial: true },
				metering: { credits_used: 1 },
				ads: [{ id: 'one' }, { id: 'two' }],
				results: [{ id: 'one' }, { id: 'two' }],
				posts: [{ id: 'one' }, { id: 'two' }],
			}),
		);
	});
	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
	const portServer = net.createServer();
	await new Promise((resolve) => portServer.listen(0, '127.0.0.1', resolve));
	const brokerPort = portServer.address().port;
	await new Promise((resolve) => portServer.close(resolve));
	const modulePath = path.join(root, 'dist/nodes/Vexqo/Vexqo.node.js');
	const preload = path.join(runDir, 'fixture.cjs');
	// Only the test loader changes the base URL. The distributed node stays fixed to api.vexqo.dev.
	await fs.writeFile(
		preload,
		`const m=require(${JSON.stringify(modulePath)}); const Real=m.Vexqo; m.Vexqo=class Vexqo extends Real {constructor(){super();this.description.requestDefaults.baseURL=${JSON.stringify('http://127.0.0.1:' + server.address().port)};}};`,
	);
	const env = Object.fromEntries(
		['PATH', 'HOME', 'TMPDIR', 'LANG']
			.filter((k) => process.env[k])
			.map((k) => [k, process.env[k]]),
	);
	Object.assign(env, {
		N8N_USER_FOLDER: runDir,
		DB_TYPE: 'sqlite',
		N8N_CUSTOM_EXTENSIONS: path.join(root, 'dist'),
		NODE_OPTIONS: `--require=${preload}`,
		N8N_DIAGNOSTICS_ENABLED: 'false',
		N8N_VERSION_NOTIFICATIONS_ENABLED: 'false',
		N8N_TEMPLATES_ENABLED: 'false',
		N8N_PERSONALIZATION_ENABLED: 'false',
		N8N_LICENSE_AUTO_RENEW_ENABLED: 'false',
		N8N_RUNNERS_MODE: 'internal',
		N8N_RUNNERS_BROKER_PORT: String(brokerPort),
	});
	async function cli(label, args, allowFailure = false) {
		const result = await new Promise((resolve, reject) => {
			const child = spawn(binary, args, { env, cwd: runDir, stdio: ['ignore', 'pipe', 'pipe'] });
			let out = '',
				err = '';
			const timer = setTimeout(() => child.kill('SIGTERM'), 120000);
			child.stdout.on('data', (c) => (out += c));
			child.stderr.on('data', (c) => (err += c));
			child.on('error', reject);
			child.on('close', (code) => {
				clearTimeout(timer);
				resolve({ code, out, err });
			});
		});
		await fs.writeFile(path.join(runDir, label + '.log'), result.out + '\n' + result.err);
		if (!allowFailure)
			assert.equal(
				result.code,
				0,
				`${label} failed:\n${result.out}\n${result.err}\nEvidence: ${runDir}`,
			);
		return result;
	}
	function workflow(id, entries) {
		const trigger = {
			id: 'manual',
			name: 'Manual Trigger',
			type: 'n8n-nodes-base.manualTrigger',
			typeVersion: 1,
			parameters: {},
			position: [0, 0],
		};
		const nodes = entries.map(([name, parameters], i) => ({
			id: 'node-' + i,
			name,
			type: 'CUSTOM.vexqo',
			typeVersion: 1,
			parameters,
			position: [300, i * 180],
			credentials: { vexqoApi: { id: 'vexqo-fixture', name: 'Fixture only' } },
		}));
		return {
			id,
			name: id,
			active: false,
			nodes: [trigger, ...nodes],
			connections: {
				'Manual Trigger': { main: [nodes.map((n) => ({ node: n.name, type: 'main', index: 0 }))] },
			},
			settings: { executionOrder: 'v1' },
		};
	}
	async function run(id, entries, allowFailure = false) {
		const file = path.join(runDir, id + '.json');
		await fs.writeFile(file, JSON.stringify(workflow(id, entries)));
		await cli('import-' + id, ['import:workflow', '--input=' + file]);
		return cli('execute-' + id, ['execute', '--id=' + id, '--rawOutput'], allowFailure);
	}
	try {
		const credentialFile = path.join(runDir, 'credentials.json');
		await fs.writeFile(
			credentialFile,
			JSON.stringify([
				{
					id: 'vexqo-fixture',
					name: 'Fixture only',
					type: 'vexqoApi',
					data: { apiKey: 'TEST_ONLY_NOT_A_REAL_KEY' },
				},
			]),
		);
		await cli('credentials', ['import:credentials', '--input=' + credentialFile]);
		const result = await run('vexqo-contract', cases);
		const start = result.out.indexOf('{\n');
		assert.notEqual(start, -1);
		const execution = JSON.parse(result.out.slice(start).trim());
		assert.equal(execution.status, 'success');
		assert.equal(captured.length, cases.length);
		for (const [name, , method, pathname, query, body = {}] of cases) {
			const index = captured.findIndex(
				(c) =>
					c.method === method &&
					c.path === pathname &&
					JSON.stringify(Object.entries(c.query).sort()) ===
						JSON.stringify(Object.entries(query).sort()),
			);
			assert.notEqual(
				index,
				-1,
				'Missing/mismatched request: ' + name + ' ' + JSON.stringify(captured),
			);
			const [call] = captured.splice(index, 1);
			assert.deepEqual(call.body, body);
			assert.equal(call.auth, 'TEST_ONLY_NOT_A_REAL_KEY');
			const output = execution.data.resultData.runData[name][0].data.main[0];
			assert.equal(output.length, 1);
			assert.equal(output[0].json.fixture, true);
			assert.deepEqual(output[0].json.metering, { credits_used: 1 });
		}
		console.log(
			'PASS 33 operations, keyword/advertiser branching, encoded queries, JSON bodies, credentials and full responses',
		);
		const splitCases = cases
			.filter(([name]) =>
				/^(HN |PH |Instagram (reels|posts|comments)|Meta keyword|Ebay search|Shop search|Reddit (search|feed))/.test(
					name,
				),
			)
			.map(([name, params]) => [name, { ...params, output: 'items' }]);
		assert.equal(splitCases.length, 18);
		const split = await run('vexqo-split', [
			...splitCases,
			[
				'Unavailable',
				{
					resource: 'instagram',
					operation: 'getComments',
					target: 'noComments',
					commentsLimit: 25,
					options: {},
					output: 'items',
				},
			],
		]);
		const splitData = JSON.parse(split.out.slice(split.out.indexOf('{\n')).trim());
		assert.deepEqual(splitData.data.resultData.runData.Unavailable[0].data.main[0], []);
		for (const [name] of splitCases)
			assert.deepEqual(
				splitData.data.resultData.runData[name][0].data.main[0].map((i) => i.json),
				[{ id: 'one' }, { id: 'two' }],
			);
		console.log('PASS per-result output for 18 operations');
		for (const status of [401, 429]) {
			const failure = await run(
				'vexqo-http-' + status,
				[
					[
						'Expected error',
						{
							resource: 'ebay',
							operation: 'search',
							q: 'http' + status,
							page: 1,
							perPage: 60,
							options: {},
						},
					],
				],
				true,
			);
			assert.match(failure.out + failure.err, new RegExp(String(status)));
			assert.ok(failure.code !== 0 || /"status": "error"/.test(failure.out));
		}
		console.log('PASS authentication and rate-limit HTTP failures remain errors');
		const before = captured.length;
		const invalid = await run(
			'vexqo-invalid-path',
			[
				[
					'Invalid identifier',
					{ resource: 'tiktok', operation: 'getProfile', username: '../account', options: {} },
				],
			],
			true,
		);
		assert.match(invalid.out + invalid.err, /Invalid identifier/);
		assert.equal(captured.length, before);
		console.log('PASS path traversal rejected before any HTTP request');
		await fs.writeFile(
			path.join(runDir, 'result.json'),
			JSON.stringify(
				{
					passed: true,
					n8n: '2.49.7',
					cases: cases.length,
					splitCases: 3,
					httpErrors: [401, 429],
					pathValidation: true,
				},
				null,
				2,
			),
		);
		console.log('Evidence: ' + runDir);
	} finally {
		await new Promise((resolve) => server.close(resolve));
	}
})().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
