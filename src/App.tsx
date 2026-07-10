import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Toaster } from '@/components/ui/sonner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  API_BASE_URL,
  changeContractStatus,
  createContract,
  getAuditLogs,
  getContracts,
  login,
} from '@/lib/api'
import type {
  AuditLog,
  Contract,
  ContractStatus,
  PagedContracts,
} from '@/lib/api'

const storedTokenKey = 'contract-approval-token'

const statusVariant: Record<
  ContractStatus,
  'outline' | 'warning' | 'success' | 'destructive'
> = {
  Draft: 'outline',
  Submitted: 'warning',
  Approved: 'success',
  Rejected: 'destructive',
}

const currency = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

function App() {
  const [token, setToken] = useState(
    () => localStorage.getItem(storedTokenKey) ?? '',
  )
  const [email, setEmail] = useState('admin@example.com')
  const [password, setPassword] = useState('password')
  const [contracts, setContracts] = useState<PagedContracts | null>(null)
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('createdAt')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [contractNumber, setContractNumber] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [contractValue, setContractValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const stats = useMemo(() => {
    const rows = contracts?.items ?? []

    return {
      total: contracts?.totalCount ?? 0,
      draft: rows.filter((contract) => contract.status === 'Draft').length,
      submitted: rows.filter((contract) => contract.status === 'Submitted')
        .length,
      approved: rows.filter((contract) => contract.status === 'Approved')
        .length,
    }
  }, [contracts])

  const handleLogout = useCallback(() => {
    localStorage.removeItem(storedTokenKey)
    setToken('')
    setContracts(null)
    setAuditLogs([])
  }, [])

  const loadData = useCallback(async () => {
    if (!token) {
      return
    }

    setLoading(true)
    setError('')

    try {
      const [contractResponse, auditResponse] = await Promise.all([
        getContracts(token, {
          page,
          pageSize: 10,
          search,
          sortBy,
          sortDirection,
        }),
        getAuditLogs(token),
      ])

      setContracts(contractResponse)
      setAuditLogs(auditResponse)
    } catch (loadError) {
      const nextError =
        loadError instanceof Error ? loadError.message : 'Unable to load data.'
      setError(nextError)
      if (nextError.includes('401')) {
        handleLogout()
      }
    } finally {
      setLoading(false)
    }
  }, [handleLogout, page, search, sortBy, sortDirection, token])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadData()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [loadData])

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      const nextToken = await login(email, password)
      localStorage.setItem(storedTokenKey, nextToken)
      setToken(nextToken)
      toast.success('Signed in successfully.')
    } catch (loginError) {
      setError(
        loginError instanceof Error ? loginError.message : 'Unable to sign in.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      await createContract(token, {
        contractNumber,
        customerName,
        contractValue: Number(contractValue),
      })
      setContractNumber('')
      setCustomerName('')
      setContractValue('')
      toast.success('Contract created as Draft.')
      setPage(1)
      await loadData()
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : 'Unable to create contract.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleWorkflow = async (
    contract: Contract,
    action: 'submit' | 'approve' | 'reject',
  ) => {
    setSubmitting(true)
    setError('')

    try {
      const updated = await changeContractStatus(token, contract.id, action)
      toast.success(`${updated.contractNumber} moved to ${updated.status}.`)
      await loadData()
    } catch (workflowError) {
      setError(
        workflowError instanceof Error
          ? workflowError.message
          : 'Unable to update contract.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const changeSort = (nextSortBy: string) => {
    if (sortBy === nextSortBy) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(nextSortBy)
      setSortDirection('asc')
    }
    setPage(1)
  }

  if (!token) {
    return (
      <>
        <Toaster />
        <main className="grid min-h-svh place-items-center bg-muted/30 p-4 sm:p-6">
          <Card className="w-full max-w-md">
            <CardHeader>
              <div className="mb-3 flex size-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <ShieldCheck aria-hidden="true" />
              </div>
              <CardTitle>Contract Approval</CardTitle>
              <CardDescription>
                Sign in to manage contract drafts, approvals, and audit history.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={handleLogin}>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    autoComplete="email"
                    placeholder="eg admin@example.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="eg password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </div>
                {error ? (
                  <p className="text-sm text-destructive">{error}</p>
                ) : null}
                <Button className="w-full" disabled={submitting} type="submit">
                  {submitting ? 'Signing in...' : 'Sign in'}
                </Button>
                <p className="break-all text-xs text-muted-foreground">
                  API target: {API_BASE_URL}
                </p>
              </form>
            </CardContent>
          </Card>
        </main>
      </>
    )
  }

  return (
    <main className="min-h-svh bg-background">
      <Toaster />
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 sm:py-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              Mini Contract Approval System
            </p>
            <h1 className="mt-1 text-xl font-semibold sm:text-2xl">
              Contract approval workspace
            </h1>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button
              type="button"
              variant="outline"
              onClick={() => void loadData()}
              disabled={loading}
            >
              <RefreshCw aria-hidden="true" />
              Refresh
            </Button>
            <Button type="button" variant="ghost" onClick={handleLogout}>
              <LogOut aria-hidden="true" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-4 px-4 py-4 sm:gap-5 sm:px-6 sm:py-5 xl:grid-cols-[340px_1fr]">
        <aside className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FilePlus2 className="size-4" aria-hidden="true" />
                New contract
              </CardTitle>
              <CardDescription>
                New records are saved as Draft by the backend.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={handleCreate}>
                <div className="space-y-2">
                  <Label htmlFor="contract-number">Contract Number</Label>
                  <Input
                    id="contract-number"
                    value={contractNumber}
                    onChange={(event) => setContractNumber(event.target.value)}
                    placeholder="eg C-001"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="customer-name">Customer Name</Label>
                  <Input
                    id="customer-name"
                    value={customerName}
                    onChange={(event) => setCustomerName(event.target.value)}
                    placeholder="eg Example Customer"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contract-value">Contract Value</Label>
                  <Input
                    id="contract-value"
                    type="number"
                    value={contractValue}
                    onChange={(event) => setContractValue(event.target.value)}
                    placeholder="eg 1000000"
                  />
                </div>
                <Button className="w-full" disabled={submitting} type="submit">
                  Create Contract
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-2">
            <Metric label="Total" value={stats.total} />
            <Metric label="Draft" value={stats.draft} />
            <Metric label="Submitted" value={stats.submitted} />
            <Metric label="Approved" value={stats.approved} />
          </div>
        </aside>

        <section className="space-y-5">
          {error && (
            <div
              className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <Card>
            <CardHeader className="gap-4 lg:flex-row lg:items-start lg:justify-between lg:space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardList className="size-4" aria-hidden="true" />
                  Contracts
                </CardTitle>
                <CardDescription>
                  Search, sort, and move contracts through valid workflow
                  actions.
                </CardDescription>
              </div>
              <div className="relative w-full lg:w-80">
                <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    setPage(1)
                  }}
                  placeholder="eg C-001 or Example Customer"
                />
              </div>
            </CardHeader>
            <CardContent>
              <div className="md:hidden">
                <ContractCards
                  contracts={contracts?.items ?? []}
                  disabled={submitting}
                  loading={loading}
                  onWorkflow={handleWorkflow}
                />
              </div>

              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortHead
                        active={sortBy === 'contractNumber'}
                        direction={sortDirection}
                        onClick={() => changeSort('contractNumber')}
                      >
                        Contract Number
                      </SortHead>
                      <SortHead
                        active={sortBy === 'customerName'}
                        direction={sortDirection}
                        onClick={() => changeSort('customerName')}
                      >
                        Customer
                      </SortHead>
                      <SortHead
                        active={sortBy === 'contractValue'}
                        direction={sortDirection}
                        onClick={() => changeSort('contractValue')}
                      >
                        Value
                      </SortHead>
                      <SortHead
                        active={sortBy === 'status'}
                        direction={sortDirection}
                        onClick={() => changeSort('status')}
                      >
                        Status
                      </SortHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {contracts?.items.map((contract) => (
                      <TableRow key={contract.id}>
                        <TableCell className="font-medium">
                          {contract.contractNumber}
                        </TableCell>
                        <TableCell>{contract.customerName}</TableCell>
                        <TableCell>
                          {currency.format(contract.contractValue)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusVariant[contract.status]}>
                            {contract.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap justify-end gap-2">
                            {contract.status === 'Draft' ? (
                              <WorkflowAction
                                action="submit"
                                contract={contract}
                                disabled={submitting}
                                onConfirm={handleWorkflow}
                              />
                            ) : null}
                            {contract.status === 'Submitted' ? (
                              <>
                                <WorkflowAction
                                  action="approve"
                                  contract={contract}
                                  disabled={submitting}
                                  onConfirm={handleWorkflow}
                                />
                                <WorkflowAction
                                  action="reject"
                                  contract={contract}
                                  disabled={submitting}
                                  onConfirm={handleWorkflow}
                                />
                              </>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {!loading && contracts?.items.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="h-24 text-center text-muted-foreground"
                        >
                          No contracts found.
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              </div>

              <div className="mt-4 flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Page {contracts?.page ?? page} of {contracts?.totalPages ?? 1}
                </span>
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((current) => current - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      loading || page >= Math.max(contracts?.totalPages ?? 1, 1)
                    }
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Audit trail</CardTitle>
              <CardDescription>
                Latest persisted backend audit entries from `/api/audit-logs`.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {auditLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="grid gap-2 rounded-md border p-3 text-sm md:grid-cols-[1fr_auto]"
                  >
                    <div>
                      <div className="break-words font-medium">{log.action}</div>
                      <div className="text-muted-foreground">
                        {log.functionName} by {log.username}
                        {log.contractId ? ` for contract #${log.contractId}` : ''}
                      </div>
                    </div>
                    <div className="text-left md:text-right">
                      <Badge
                        variant={
                          log.result === 'Success' ? 'success' : 'destructive'
                        }
                      >
                        {log.result}
                      </Badge>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {log.durationMs}ms
                      </div>
                    </div>
                    {log.errorMessage ? (
                      <p className="text-sm text-destructive">
                        {log.errorMessage}
                      </p>
                    ) : null}
                  </div>
                ))}
                {!auditLogs.length ? (
                  <p className="text-sm text-muted-foreground">
                    No audit entries returned yet.
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardContent className="p-3 sm:p-4">
        <div className="text-xl font-semibold sm:text-2xl">{value}</div>
        <div className="text-sm text-muted-foreground">{label}</div>
      </CardContent>
    </Card>
  )
}

function ContractCards({
  contracts,
  disabled,
  loading,
  onWorkflow,
}: {
  contracts: Contract[]
  disabled: boolean
  loading: boolean
  onWorkflow: (
    contract: Contract,
    action: 'submit' | 'approve' | 'reject',
  ) => Promise<void>
}) {
  if (!loading && contracts.length === 0) {
    return (
      <div className="rounded-md border px-4 py-10 text-center text-sm text-muted-foreground">
        No contracts found.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {contracts.map((contract) => (
        <div key={contract.id} className="rounded-md border p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="break-words font-medium">
                {contract.contractNumber}
              </div>
              <div className="mt-1 break-words text-sm text-muted-foreground">
                {contract.customerName}
              </div>
            </div>
            <Badge variant={statusVariant[contract.status]}>
              {contract.status}
            </Badge>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-xs uppercase text-muted-foreground">
                Value
              </div>
              <div className="mt-1 font-medium">
                {currency.format(contract.contractValue)}
              </div>
            </div>
            <div>
              <div className="text-xs uppercase text-muted-foreground">
                Created
              </div>
              <div className="mt-1 font-medium">
                {new Date(contract.createdAt).toLocaleDateString('id-ID')}
              </div>
            </div>
          </div>

          {(contract.status === 'Draft' || contract.status === 'Submitted') && (
            <div className="mt-3 grid gap-2">
              {contract.status === 'Draft' ? (
                <WorkflowAction
                  action="submit"
                  contract={contract}
                  disabled={disabled}
                  fullWidth
                  onConfirm={onWorkflow}
                />
              ) : null}
              {contract.status === 'Submitted' ? (
                <div className="grid grid-cols-2 gap-2">
                  <WorkflowAction
                    action="approve"
                    contract={contract}
                    disabled={disabled}
                    fullWidth
                    onConfirm={onWorkflow}
                  />
                  <WorkflowAction
                    action="reject"
                    contract={contract}
                    disabled={disabled}
                    fullWidth
                    onConfirm={onWorkflow}
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function WorkflowAction({
  action,
  contract,
  disabled,
  fullWidth = false,
  onConfirm,
}: {
  action: 'submit' | 'approve' | 'reject'
  contract: Contract
  disabled: boolean
  fullWidth?: boolean
  onConfirm: (
    contract: Contract,
    action: 'submit' | 'approve' | 'reject',
  ) => Promise<void>
}) {
  const copy = {
    submit: {
      label: 'Submit',
      title: 'Submit this contract?',
      description:
        'This moves the contract from Draft to Submitted so it can be approved or rejected.',
      icon: null,
      triggerVariant: 'outline' as const,
      confirmClassName: '',
    },
    approve: {
      label: 'Approve',
      title: 'Approve this contract?',
      description:
        'This marks the submitted contract as Approved. The backend will reject this action if the status is no longer Submitted.',
      icon: <CheckCircle2 aria-hidden="true" />,
      triggerVariant: 'default' as const,
      confirmClassName: '',
    },
    reject: {
      label: 'Reject',
      title: 'Reject this contract?',
      description:
        'This marks the submitted contract as Rejected. The backend will reject this action if the status is no longer Submitted.',
      icon: <XCircle aria-hidden="true" />,
      triggerVariant: 'destructive' as const,
      confirmClassName:
        'bg-destructive text-destructive-foreground hover:bg-destructive/90',
    },
  }[action]

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          className={fullWidth ? 'w-full' : undefined}
          size="sm"
          variant={copy.triggerVariant}
          disabled={disabled}
        >
          {copy.icon}
          {copy.label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>
            {copy.description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="rounded-md border bg-muted/40 p-3 text-sm">
          <div className="font-medium">{contract.contractNumber}</div>
          <div className="text-muted-foreground">{contract.customerName}</div>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel className="w-full sm:w-auto">
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            className={`w-full sm:w-auto ${copy.confirmClassName}`}
            onClick={() => void onConfirm(contract, action)}
          >
            {copy.label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function SortHead({
  active,
  direction,
  children,
  onClick,
}: {
  active: boolean
  direction: 'asc' | 'desc'
  children: ReactNode
  onClick: () => void
}) {
  return (
    <TableHead>
      <button
        className="inline-flex items-center gap-1 text-left"
        type="button"
        onClick={onClick}
      >
        {children}
        <span className="text-[10px] text-muted-foreground">
          {active ? (direction === 'asc' ? 'ASC' : 'DESC') : ''}
        </span>
      </button>
    </TableHead>
  )
}

export default App
