export type Features = { personal: true, household: boolean, business: boolean }
export type Workspace = { userId: string, workspaceId: string, name: string, features: Features }
export type Setup = { setupToken: string, totpUri: string }
export type RecoveryCodes = { recoveryCodes: string[] }

export class ApiError extends Error {
  constructor(readonly code: string, readonly status: number) {
    super(code)
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: object
  signal?: AbortSignal
}

export async function api<T>(path: string, { method, body, signal }: Options = {}): Promise<T> {
  const response = await fetch('/api/v1/' + path, {
    method: method ?? (body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', 'X-PennyOS': '1' },
    cache: 'no-store',
    redirect: 'error',
    signal,
    body: body && JSON.stringify(body),
  })
  if (response.status === 204) return undefined as T
  const data = await response.json()
  if (!response.ok) throw new ApiError(data.code, response.status)
  return data
}

const errors: Record<string, string> = {
  authentication_required: 'Check your sign-in details. Use an unused code or start again if the challenge expired.',
  fresh_authentication_required: 'Verify your identity below, then retry your change.',
  invalid_request: 'Check the required fields and try again.',
  try_again_later: 'Too many attempts. Wait five minutes before trying again.',
  conflict: 'This item has changed. Refresh the page to see the current value.',
  workspace_access_denied: 'You no longer have access to this workspace.',
  not_found: 'This record is unavailable. Check the selected workspace.',
  invalid_request_origin: 'This site is not configured for sign-in. Ask the operator to check the browser origin.',
  invalid_ownership: 'Enter a percentage from 0 to 100 with up to four decimal places.',
  outside_selection: 'Choose the owner’s view before adding an account.',
  invalid_transaction: 'Use a valid date, description and signed amount. Provide nonnegative basis only for a sale.',
  invalid_transaction_details: 'Check the name, payment channel, posting date and notes.',
  personal_only: 'Choose only the Personal view for credit history.',
  invalid_credit_history: 'Check each score, date, source and model. Use whole numbers for scores and alerts.',
  duplicate_score: 'This source and model already have a score on that date. Edit that score or choose another date.',
  invalid_tag: 'Use unique tags of up to 80 characters each. Separate tags with commas.',
  invalid_category: 'Choose a unique category name of up to 80 characters.',
  invalid_parent: 'Choose a top-level category as the parent.',
  invalid_budget: 'Choose a unique budget name of up to 100 characters.',
  invalid_recurring: 'Check the scheduled name, start date and reminder. Paid dates must be today or earlier.',
  invalid_goal: 'Choose a name, target date and positive savings amount.',
  invalid_linked_account: 'Choose an available account with the same currency or remove the account link.',
  invalid_budget_period: 'Check the dates. Periods in this budget cannot overlap.',
  invalid_allocation: 'Choose each category once. Remove its allocations before deleting a category.',
  allocation_over_limit: 'Keep allocations within the spending target and each parent’s limit.',
  unsupported_currency: 'Select a supported account currency.',
  period_closed: 'Closed periods cannot be changed.',
  label_in_use: 'This name is used by a transaction or rule. Update those records first.',
  import_applied: 'This import has already been applied. Its history is kept with the transactions.',
  invalid_rule: 'Enter a name and description to match. Check the direction, source and priority.',
  invalid_rule_conditions: 'Check each condition and value. Use a positive amount or zero for amount comparisons.',
  invalid_rule_name: 'Enter a display name of up to 240 characters.',
  missing_rule_action: 'Choose at least one action to take when this rule matches.',
  draft_rule: 'Activate or pause the rule before applying it.',
  invalid_rule_range: 'Minimum amount cannot exceed maximum amount.',
  rule_review_changed: 'Matching transactions changed. Test the rule again before applying it.',
  invalid_mapping_name: 'Choose a unique mapping name of up to 80 characters, or replace an existing mapping.',
  invalid_preview: 'Correct the listed rows and preview a new file before applying.',
  activity_source_required: 'Select the account’s verified activity source and preview again.',
  activity_source_changed: 'The activity source changed. Reload the account to check the new source before continuing.',
  source_verified: 'This match has already been confirmed. Reload the account to see its current sources.',
  invalid_split: 'Use at least two positive amounts with a category for each part.',
  split_total_mismatch: 'The parts must add up to the full transaction amount.',
  split_in_use: 'Remove the split before changing the original amount or classification.',
  invalid_classification: 'Choose a supported classification and check the category and reference.',
  imported_transaction: 'Statement transactions stay in the import history. You can ignore an entry in Edit details.',
  transaction_removed: 'This manual entry was removed. Restore it from the account before trying again.',
  transaction_changed: 'This transaction changed since you opened it. Load the latest transaction to replace your draft and review it again.',
  invalid_name: 'Enter a name of up to 120 characters without control characters.',
  invalid_institution: 'Enter a bank or institution name of up to 120 characters without control characters.',
  invalid_amount: 'Use a decimal amount with up to 16 whole digits and two decimal places.',
  negative_amount: 'Enter a positive amount or zero for debts and positions.',
  invalid_selection: 'Choose one data mode and a valid selection.',
  opening_balance_required: 'Choose a date with a recorded starting balance. Reload the account if its source has changed.',
  invalid_period: 'Choose a start date on or before the end date, through today in UTC.',
  invalid_date: 'Use a valid date no later than today.',
  invalid_target_mix: 'Use a positive percentage for each target, with up to two decimal places and a total of 100%.',
  invalid_symbol: 'Use a unique symbol of up to 32 characters for each holding.',
  invalid_quantity: 'Enter a quantity above zero with up to eight decimal places.',
  invalid_source: 'Provide both a source name and a non-secret reference.',
  invalid_embedded_debt: 'Choose a reported asset with the same owner and currency.',
  archive_linked_debt: 'Remove the link between the debt and its asset before archiving either account.',
  archive_linked_plan: 'Unlink this account from recurring items and savings goals first. Check combined views as well.',
  unlink_debt_first: 'Remove linked debt before changing ownership or valuation method.',
  context_disabled: 'This view is unavailable. Choose an enabled view in the current workspace.',
  unverified_source: 'Check the source match before entering values.',
  request_too_large: 'The server couldn’t accept this request. Check your selections and try again.',
  upload_unavailable: 'This upload is incomplete or has expired. Choose Change file or account and preview the file again.',
}

export function messageFor(error: unknown) {
  if (error instanceof ApiError && errors[error.code]) return errors[error.code]!
  if (error instanceof DOMException && error.name === 'NotAllowedError') return 'The passkey request was cancelled or timed out.'
  if (error instanceof Error && error.message === 'passkey_unsupported') return 'Use a passkey-capable browser on HTTPS or localhost.'
  return 'Could not confirm the result. Check the connection and try again.'
}

type PasskeyOptions<T> = { token: string, options: { publicKey: T } }

export async function usePasskey(action: 'login' | 'enroll' | 'verify', remember = false) {
  if (!window.PublicKeyCredential || !PublicKeyCredential.parseRequestOptionsFromJSON
    || !PublicKeyCredential.parseCreationOptionsFromJSON) throw new Error('passkey_unsupported')
  const prefix = action === 'verify' ? 'auth/reauth/passkey/' : 'auth/passkeys/' + action + '/'
  const start = prefix + 'start'
  let credential: Credential | null
  let token: string
  if (action === 'enroll') {
    const response = await api<PasskeyOptions<PublicKeyCredentialCreationOptionsJSON>>(start, { body: {} })
    token = response.token
    credential = await navigator.credentials.create({
      publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(response.options.publicKey),
    })
  }
  else {
    const response = await api<PasskeyOptions<PublicKeyCredentialRequestOptionsJSON>>(start, { body: {} })
    token = response.token
    credential = await navigator.credentials.get({
      publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(response.options.publicKey),
    })
  }
  if (!(credential instanceof PublicKeyCredential)) throw new DOMException('Cancelled', 'NotAllowedError')
  await api(prefix + 'finish', { body: { token, credential: credential.toJSON(), remember: action === 'login' ? remember : undefined } })
}
