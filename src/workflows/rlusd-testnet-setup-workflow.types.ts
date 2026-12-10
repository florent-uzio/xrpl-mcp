import z from 'zod'
import { workflowNetworkSchema } from '../helpers'
import { addressSchema, fundingAmountSchema, resultShape, txnResultSchema, walletRecordSchema } from './results'

/** The RLUSD issuer on XRPL Testnet and Devnet: the same address on both (checked on ledger: it issues RLUSD). */
export const RLUSD_TESTNET_ISSUER = 'rpcFL7MzZvGYFCihoUx9nrhhgAp4nSDdvG'

/** The test RLUSD faucet. It has no API: a person signs in with GitHub and claims for a wallet address. */
export const RLUSD_FAUCET_URL = 'https://tryrlusd.com/'

/** The faucet pays at most 10,000 RLUSD in total to one wallet, so a larger limit is never reached. */
const DEFAULT_TRUSTLINE_LIMIT = '10000'

export const rlusdTestnetSetupWorkflowSchema = z.object({
  network: workflowNetworkSchema(['testnet', 'devnet'], 'Network to use for the workflow'),
  fundingAmount: fundingAmountSchema,
  trustlineLimit: z
    .string()
    .regex(/^\d+(\.\d+)?$/, 'Must be a positive amount, e.g. "10000"')
    .default(DEFAULT_TRUSTLINE_LIMIT)
    .describe(`RLUSD trust line limit. Default ${DEFAULT_TRUSTLINE_LIMIT}, the most the faucet gives one wallet`),
})

/** Step 1 output: the input plus the funded wallet. */
export const walletSchema = rlusdTestnetSetupWorkflowSchema.extend({ wallet: walletRecordSchema })

/** Step 2 output: the wallet plus the transactions sent so far. */
export const trustLineSchema = walletSchema.extend({
  txnResults: z.array(txnResultSchema).describe('Array of transaction results from this step'),
})

/** Workflow output: no seed (it stays in the record). The wallet still needs its RLUSD from the faucet. */
export const rlusdTestnetSetupResultSchema = z.object({
  ...resultShape,
  address: addressSchema.describe('The new funded wallet, with an RLUSD trust line but no RLUSD yet'),
  currency: z.string().describe('RLUSD currency code, as sent to the ledger (hex)'),
  issuer: addressSchema,
  faucetUrl: z.string(),
  nextStep: z.string().describe('What the user does now to receive test RLUSD'),
})
