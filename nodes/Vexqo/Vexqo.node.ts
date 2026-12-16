import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { resourceProperties } from './resources';

export class Vexqo implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Vexqo',
		name: 'vexqo',
		icon: { light: 'file:vexqo.svg', dark: 'file:vexqo.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Research ads, creators, communities, products, search trends and Perplexity answers',
		defaults: { name: 'Vexqo' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'vexqoApi', required: true }],
		requestDefaults: {
			timeout: 180000,
			baseURL: 'https://api.vexqo.dev',
			headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				default: 'meta',
				options: [
					{ name: 'Account', value: 'account' },
					{ name: 'eBay', value: 'ebay' },
					{ name: 'Google Trends Search', value: 'googleTrends' },
					{ name: 'Hacker News Item', value: 'hackerNews' },
					{ name: 'Instagram', value: 'instagram' },
					{ name: 'Meta Ad', value: 'meta' },
					{ name: 'Perplexity', value: 'perplexity' },
					{ name: 'Product Hunt', value: 'productHunt' },
					{ name: 'Product Research', value: 'research' },
					{ name: 'Reddit', value: 'reddit' },
					{ name: 'Shopify Product', value: 'shopify' },
					{ name: 'TikTok', value: 'tiktok' },
					{ name: 'TikTok Shop', value: 'tiktokShop' },
				],
			},
			...resourceProperties,
		],
	};
}
