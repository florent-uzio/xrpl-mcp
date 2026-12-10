import { createStep, createWorkflow } from '@mastra/core/workflows'
import { TrustSet } from 'xrpl'
import { currencyCodeToHex, getXrplClient, saveFlowRecord, supportedNetworksText } from '../helpers'
import { attempt, fundWallets, submitStep } from './steps'
import {
  RLUSD_FAUCET_URL,
  RLUSD_TESTNET_ISSUER,
  rlusdTestnetSetupResultSchema,
  rlusdTestnetSetupWorkflowSchema,
  trustLineSchema,
  walletSchema,
} from './rlusd-testnet-setup-workflow.types'

const RLUSD = currencyCodeToHex('RLUSD')

/** Step 1: creates a wallet and funds it with XRP from the faucet. */
const createWallet = createStep({
  id: 'create-wallet',
  description: 'Creates a wallet and funds it with test XRP',
  inputSchema: rlusdTestnetSetupWorkflowSchema,
  outputSchema: walletSchema,
  execute: async ({ inputData }) =>
    attempt('create the wallet', async () => {
      const [wallet] = await fundWallets(await getXrplClient(inputData.network), 1, inputData.fundingAmount)
      return { ...inputData, wallet }
    }),
})

/** Step 2: the wallet creates its RLUSD trust line to the testnet issuer. */
const createTrustLine = createStep({
  id: 'create-trust-line',
  description: 'Creates the RLUSD trust line to the testnet RLUSD issuer',
  inputSchema: walletSchema,
  outputSchema: trustLineSchema,
  execute: async ({ inputData }) => {
    const { wallet, network, trustlineLimit } = inputData

    return attempt('create the RLUSD trust line', async () => {
      const tx: TrustSet = {
        TransactionType: 'TrustSet',
        Account: wallet.address,
        LimitAmount: { currency: RLUSD, issuer: RLUSD_TESTNET_ISSUER, value: trustlineLimit },
      }
      const { result } = await submitStep(
        await getXrplClient(network),
        tx,
        wallet,
        `Created RLUSD trust line for ${wallet.address}`,
      )
      return { ...inputData, txnResults: [result] }
    })
  },
})

/** Step 3: saves the wallet (with its seed) to a record file and tells the user how to get the RLUSD. */
const recordResults = createStep({
  id: 'record-results',
  description: 'Saves the wallet and transaction results of this run to a record file',
  inputSchema: trustLineSchema,
  outputSchema: rlusdTestnetSetupResultSchema,
  execute: async ({ inputData }) => {
    const { wallet, network, trustlineLimit, txnResults } = inputData

    return attempt('save the record', async () => {
      const { record, path } = await saveFlowRecord({
        flow: 'rlusd-testnet-setup',
        network,
        data: { wallet, currency: RLUSD, issuer: RLUSD_TESTNET_ISSUER, trustlineLimit, txnResults },
      })

      return {
        network,
        address: wallet.address,
        currency: RLUSD,
        issuer: RLUSD_TESTNET_ISSUER,
        faucetUrl: RLUSD_FAUCET_URL,
        nextStep: `Open ${RLUSD_FAUCET_URL}, sign in with GitHub, pick XRPL ${network.includes('devnet') ? 'Devnet' : 'Testnet'} and claim test RLUSD for ${wallet.address}. The faucet has no API, so a person must do this once (up to 100 RLUSD per 24 hours).`,
        txnResults,
        recordId: record.id,
        recordPath: path,
      }
    })
  },
})

/**
 * Gets a wallet ready to receive test RLUSD: create and fund a wallet -> create the RLUSD trust line -> record.
 * The RLUSD itself comes from the tryrlusd.com faucet, which has no API, so the result tells the user to claim it.
 */
const rlusdTestnetSetupWorkflow = createWorkflow({
  id: 'rlusd-testnet-setup-workflow',
  description: `Prepares a wallet for test RLUSD on an XRPL testnet or devnet: creates and funds a wallet with XRP, creates its RLUSD trust line to the testnet RLUSD issuer, and saves a record (address and seed, retrievable with the getFlowRecords tool). It does not send RLUSD: the user claims it at ${RLUSD_FAUCET_URL} (GitHub sign-in, no API) for the returned address.
${supportedNetworksText(['testnet', 'devnet'])}`,
  inputSchema: rlusdTestnetSetupWorkflowSchema,
  outputSchema: rlusdTestnetSetupResultSchema,
})
  .then(createWallet)
  .then(createTrustLine)
  .then(recordResults)

rlusdTestnetSetupWorkflow.commit()

export { rlusdTestnetSetupWorkflow }
