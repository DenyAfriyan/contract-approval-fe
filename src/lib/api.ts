const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ??
  'http://localhost:5155'

type ApiObject = Record<string, unknown>

export type ContractStatus = 'Draft' | 'Submitted' | 'Approved' | 'Rejected'

export type Contract = {
  id: number
  contractNumber: string
  customerName: string
  contractValue: number
  status: ContractStatus
  createdAt: string
}

export type PagedContracts = {
  items: Contract[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  search?: string
  sortBy: string
  sortDirection: string
}

export type AuditLog = {
  id: number
  timestamp: string
  functionName: string
  action: string
  username: string
  contractId?: number
  oldStatus?: string
  newStatus?: string
  result: string
  errorMessage?: string
  durationMs: number
}

export type ContractQuery = {
  page: number
  pageSize: number
  search: string
  sortBy: string
  sortDirection: string
}

export type CreateContractPayload = {
  contractNumber: string
  customerName: string
  contractValue: number
}

function pick<T>(value: ApiObject, camel: string, pascal: string): T {
  return (value[camel] ?? value[pascal]) as T
}

function normalizeContract(value: ApiObject): Contract {
  return {
    id: pick<number>(value, 'id', 'Id'),
    contractNumber: pick<string>(value, 'contractNumber', 'ContractNumber'),
    customerName: pick<string>(value, 'customerName', 'CustomerName'),
    contractValue: Number(pick<number>(value, 'contractValue', 'ContractValue')),
    status: pick<ContractStatus>(value, 'status', 'Status'),
    createdAt: pick<string>(value, 'createdAt', 'CreatedAt'),
  }
}

function normalizeAuditLog(value: ApiObject): AuditLog {
  return {
    id: pick<number>(value, 'id', 'Id'),
    timestamp: pick<string>(value, 'timestamp', 'Timestamp'),
    functionName: pick<string>(value, 'functionName', 'FunctionName'),
    action: pick<string>(value, 'action', 'Action'),
    username: pick<string>(value, 'username', 'Username'),
    contractId: pick<number | undefined>(value, 'contractId', 'ContractId'),
    oldStatus: pick<string | undefined>(value, 'oldStatus', 'OldStatus'),
    newStatus: pick<string | undefined>(value, 'newStatus', 'NewStatus'),
    result: pick<string>(value, 'result', 'Result'),
    errorMessage: pick<string | undefined>(value, 'errorMessage', 'ErrorMessage'),
    durationMs: pick<number>(value, 'durationMs', 'DurationMs'),
  }
}

function getErrorMessage(body: unknown) {
  if (!body || typeof body !== 'object') {
    return 'Request failed.'
  }

  const value = body as ApiObject
  const validationErrors = value.errors ?? value.Errors

  if (validationErrors && typeof validationErrors === 'object') {
    const messages = Object.entries(validationErrors as Record<string, unknown>)
      .flatMap(([field, fieldErrors]) => {
        if (Array.isArray(fieldErrors)) {
          return fieldErrors.map((error) => `${field}: ${String(error)}`)
        }

        return [`${field}: ${String(fieldErrors)}`]
      })
      .filter(Boolean)

    if (messages.length > 0) {
      return messages.join(' ')
    }
  }

  return String(
    value.message ??
      value.Message ??
      value.title ??
      value.Title ??
      'Request failed.',
  )
}

async function request<T>(
  path: string,
  token: string | null,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  })

  const text = await response.text()
  const body = text ? JSON.parse(text) : null

  if (!response.ok) {
    throw new Error(getErrorMessage(body))
  }

  return body as T
}

export async function login(email: string, password: string) {
  const response = await request<{ token?: string; Token?: string }>(
    '/api/auth/login',
    null,
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    },
  )

  return response.token ?? response.Token ?? ''
}

export async function getContracts(token: string, query: ContractQuery) {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
    search: query.search,
    sortBy: query.sortBy,
    sortDirection: query.sortDirection,
  })

  const response = await request<ApiObject>(
    `/api/contracts?${params.toString()}`,
    token,
  )

  const items = pick<ApiObject[]>(response, 'items', 'Items') ?? []

  return {
    items: items.map(normalizeContract),
    page: pick<number>(response, 'page', 'Page'),
    pageSize: pick<number>(response, 'pageSize', 'PageSize'),
    totalCount: pick<number>(response, 'totalCount', 'TotalCount'),
    totalPages: pick<number>(response, 'totalPages', 'TotalPages'),
    search: pick<string | undefined>(response, 'search', 'Search'),
    sortBy: pick<string>(response, 'sortBy', 'SortBy'),
    sortDirection: pick<string>(response, 'sortDirection', 'SortDirection'),
  } satisfies PagedContracts
}

export async function createContract(
  token: string,
  payload: CreateContractPayload,
) {
  const response = await request<ApiObject>('/api/contracts', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })

  return normalizeContract(response)
}

export async function changeContractStatus(
  token: string,
  id: number,
  action: 'submit' | 'approve' | 'reject',
) {
  const response = await request<ApiObject>(`/api/contracts/${id}/${action}`, token, {
    method: 'POST',
  })

  return normalizeContract(response)
}

export async function getAuditLogs(token: string) {
  const response = await request<ApiObject[]>('/api/audit-logs?take=25', token)

  return response.map(normalizeAuditLog)
}

export { API_BASE_URL }
