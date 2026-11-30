import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BadgeCheck, Bot, Check, Fingerprint, Link2, PenLine, RefreshCw, Users, X } from 'lucide-react'
import type { Address, Hex } from 'viem'
import {
  checkGas, getSignoff, hasAgentId, listSigners, message, openedId, parseId, sameAddress, shortAddress,
  signedTime, signoffDeployment, type Intent, type SignoffData,
} from './chain'
import {
  byteLength, fingerprint, linkedDraft, maxBytes, normalize, reviewFragment, saveSignoffDraft, savedSignoffDraft,
  signoffPath, type Draft,
} from './documents'
import { CopyButton, ErrorText, ExplorerLink, Upload } from './ui'
import { useWallet } from './wallet'
import type { Transaction } from './transaction'

const agentGuide = 'https://github.com/thesithunyein/relaymark/blob/main/skills/relaymark-signoff/SKILL.md'

function displayDate(timestamp: bigint | number) {
  return new Date(Number(timestamp) * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function Offline() {
  return <section className="inner-page verify-page"><Link className="back" to="/"><ArrowLeft size={16} /> Workspace</Link>
    <div className="page-heading"><h1>Open sign-offs are offline</h1><p>They open when the sign-off contract is connected.</p></div></section>
}

export function AgentWalletNote() {
  return <div className="aside-item"><Bot size={20} /><div><h3>Using the Agentic Wallet?</h3>
    <p>Turn on Developer Mode in the Binance App, choose <strong>Use wallet CLI</strong> when you connect, and paste the
      command Relaymark gives you. Your agent can follow the <a className="inline-link" href={agentGuide} target="_blank" rel="noreferrer">Relaymark skill</a>.
      You confirm every transaction.</p></div></div>
}

export function SignoffCompose({ setAction }: { setAction: (action: Transaction) => void }) {
  const { active, setOpen } = useWallet()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [errors, setErrors] = useState<{ title?: string; body?: string }>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!signoffDeployment) return <Offline />

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!active) { setOpen(true); return }
    const text = normalize(body)
    const invalid: typeof errors = {}
    if (!title.trim()) invalid.title = 'Give this sign-off a title.'
    if (!text.trim()) invalid.body = 'Paste or upload the exact text.'
    else if (byteLength(text) > maxBytes) invalid.body = 'Keep the text under 250 KB.'
    setErrors(invalid)
    if (invalid.title || invalid.body) return
    const author = active.account
    const intent: Intent = { functionName: 'open', args: [fingerprint(text)] }
    setBusy(true)
    try {
      if (!await hasAgentId(author)) throw new Error('Connect the wallet that holds your Agent ID.')
      await checkGas(author, intent)
    } catch (error) { setError(message(error)); return }
    finally { setBusy(false) }
    const draft: Draft = { title: title.trim(), body: text }
    setAction({
      intent,
      title: 'Open sign-off',
      description: 'Record the text fingerprint so any Agent ID holder can sign it.',
      onSuccess: receipt => {
        const id = openedId(receipt)
        saveSignoffDraft(id, draft)
        navigate(signoffPath(id), { state: { justCreated: true } })
      },
    })
  }

  return <section className="inner-page">
    <Link className="back" to="/"><ArrowLeft size={16} /> Workspace</Link>
    <div className="page-heading"><h1>New open sign-off</h1><p>Publish one exact text. Any Agent ID holder can sign it from your link.</p></div>
    <div className="work-grid">
      <div className="receipt-content">
        <form className="panel form-panel" noValidate onSubmit={submit}>
          <div className="field">
            <label htmlFor="signoff-title">Title</label>
            <input id="signoff-title" value={title} maxLength={100} aria-invalid={!!errors.title}
              onChange={e => { setTitle(e.target.value); setErrors(current => ({ ...current, title: undefined })) }} placeholder="v1.2 release notes" />
            {errors.title && <p className="error">{errors.title}</p>}
          </div>
          <div className="field">
            <div className="field-row"><label htmlFor="signoff-body">Text to sign</label>
              <Upload onText={text => { setBody(text); setErrors(current => ({ ...current, body: undefined })) }} onError={setError} /></div>
            <textarea id="signoff-body" value={body} rows={11} aria-invalid={!!errors.body}
              onChange={e => { setBody(e.target.value); setErrors(current => ({ ...current, body: undefined })) }}
              placeholder="Paste the exact text people will sign." />
            {errors.body && <p className="error">{errors.body}</p>}
          </div>
          <ErrorText>{error}</ErrorText>
          <div className="form-actions"><Link to="/" className="button quiet">Cancel</Link>
            <button className="button primary" type="submit" disabled={busy} aria-busy={busy}>
              {busy ? 'Checking wallet…' : active ? 'Open sign-off' : 'Connect wallet'} <ArrowRight size={17} />
            </button>
          </div>
        </form>
      </div>
      <aside className="sidebar">
        <div className="aside-item"><Users size={20} /><div><h3>One link, many signers</h3><p>Share the link. Each Agent ID holder signs once with one transaction.</p></div></div>
        <div className="aside-item"><BadgeCheck size={20} /><div><h3>Agent ID on every signature</h3><p>The contract checks the Agent ID registry on-chain. Agent IDs are one per person and can’t be transferred.</p></div></div>
        <AgentWalletNote />
      </aside>
    </div>
  </section>
}

export function SignoffPage(props: { setAction: (action: Transaction) => void }) {
  const { id: raw } = useParams()
  const id = parseId(raw ?? '')
  if (!signoffDeployment) return <Offline />
  if (!id) return <section className="inner-page"><div className="page-heading"><h1>Sign-off not found</h1><p>Check the link.</p></div></section>
  return <SignoffScreen key={id.toString()} id={id} {...props} />
}

type Signer = { address: Address; signedAt: number }

function SignoffScreen({ id, setAction }: { id: bigint; setAction: (action: Transaction) => void }) {
  const location = useLocation()
  const { active, setOpen } = useWallet()
  const [signoff, setSignoff] = useState<SignoffData>()
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [draft, setDraft] = useState<Draft>(() => savedSignoffDraft(id) ?? { title: 'Sign-off #' + id, body: '' })
  const [draftError, setDraftError] = useState('')
  const [signers, setSigners] = useState<Signer[]>([])
  const [next, setNext] = useState<bigint>(0n)
  const [mine, setMine] = useState(0)
  const [holder, setHolder] = useState<boolean>()
  const [share, setShare] = useState<string>()
  const [transaction, setTransaction] = useState<Hex>()
  const [candidate, setCandidate] = useState('')
  const [result, setResult] = useState<'match' | 'mismatch'>()
  const account = active?.account
  const isAuthor = sameAddress(account, signoff?.author)
  const match = Boolean(signoff && draft.body && fingerprint(draft.body) === signoff.digest)
  const bare = window.location.origin + signoffPath(id)

  useEffect(() => {
    let live = true
    setError('')
    Promise.all([getSignoff(id), listSigners(id)]).then(([data, page]) => {
      if (!live) return
      setSignoff(data); setSigners(page.signers); setNext(page.next); setLoaded(true)
    }).catch(error => { if (live) { setError(message(error)); setLoaded(true) } })
    return () => { live = false }
  }, [id, refresh])

  useEffect(() => {
    let live = true
    setMine(0); setHolder(undefined)
    if (account) {
      signedTime(id, account).then(time => { if (live) setMine(time) }).catch(() => {})
      hasAgentId(account).then(value => { if (live) setHolder(value) }).catch(() => {})
    }
    return () => { live = false }
  }, [id, account, refresh])

  useEffect(() => {
    let live = true
    setDraftError('')
    linkedDraft(location.hash).then(data => { if (live && data) setDraft(data) })
      .catch(() => { if (live) setDraftError('This link could not open the text. Ask the author for the file.') })
    return () => { live = false }
  }, [location.hash])

  useEffect(() => {
    let live = true
    setShare(undefined)
    if (match) {
      saveSignoffDraft(id, draft)
      reviewFragment(draft).then(fragment => { if (live && fragment) setShare(bare + fragment) }).catch(() => {})
    }
    return () => { live = false }
  }, [bare, draft, id, match])

  async function more() {
    if (!next) return
    try {
      const page = await listSigners(id, next)
      setSigners(current => [...current, ...page.signers.filter(s => !current.some(c => sameAddress(c.address, s.address)))])
      setNext(page.next)
    } catch (error) { setError(message(error)) }
  }

  function act(intent: Intent, title: string, description: string) {
    if (!active) { setOpen(true); return }
    setAction({
      intent, title, description,
      onSuccess: receipt => { setTransaction(receipt.transactionHash); setRefresh(value => value + 1) },
    })
  }

  function verify(event: FormEvent) {
    event.preventDefault()
    if (!signoff || !candidate.trim()) return
    setResult(fingerprint(candidate) === signoff.digest ? 'match' : 'mismatch')
  }

  if (loaded && !error && (!signoff || signoff.author === '0x0000000000000000000000000000000000000000')) {
    return <section className="inner-page"><Link className="back" to="/"><ArrowLeft size={16} /> Workspace</Link>
      <div className="page-heading"><h1>Sign-off not found</h1><p>Check the link or the sign-off number.</p></div></section>
  }

  return <section className="inner-page">
    <Link className="back" to="/"><ArrowLeft size={16} /> Workspace</Link>
    {!signoff ? <div className="panel form-panel">
      {error ? <><ErrorText>{error}</ErrorText><button className="button secondary" onClick={() => setRefresh(value => value + 1)}>Try again</button></>
        : <div role="status" aria-label="Loading sign-off"><div className="skeleton" /><div className="skeleton" /></div>}
    </div> : <>
      <div className="page-heading receipt-heading">
        <div><span className="receipt-number">SIGN-OFF #{id.toString()}</span>
          <h1>{match ? draft.title : 'Open sign-off'}</h1><p>Opened {displayDate(signoff.createdAt)}</p></div>
        <div className="receipt-heading-actions">
          <span className={'status ' + (signoff.closed ? 'status-4' : 'status-2')}><i />{signoff.closed ? 'Closed' : 'Open'}</span>
          <button className="icon-button" type="button" aria-label="Refresh sign-off" onClick={() => setRefresh(value => value + 1)}><RefreshCw size={16} /></button>
        </div>
      </div>
      {location.state?.justCreated && <p role="status" className="info success"><Check size={17} /> Sign-off opened. Copy the link and share it.</p>}
      {transaction && <p role="status" className="info success"><Check size={17} /> Recorded. <ExplorerLink type="tx" value={transaction}>View transaction</ExplorerLink></p>}
      <ErrorText>{error}</ErrorText>
      <div className="work-grid receipt-grid">
        <div className="receipt-content">
          <section className="panel form-panel">
            <div className="field-row"><h2><Users size={20} /> {signoff.signatures} Agent ID {signoff.signatures === 1 ? 'holder' : 'holders'} signed this exact text</h2></div>
            {match ? <pre className="paper-text">{draft.body}</pre> : <>
              {draft.body && <p className="info mismatch"><X size={17} /> This text does not match the recorded fingerprint.</p>}
              <ErrorText>{draftError}</ErrorText>
              <div className="field"><div className="field-row"><label htmlFor="signoff-text">Text from the author</label>
                <Upload onText={body => setDraft(current => ({ ...current, body }))} onError={setDraftError} /></div>
                <textarea id="signoff-text" value={draft.body} rows={7} placeholder="Open the full sign-off link, upload a file, or paste the text."
                  onChange={e => setDraft(current => ({ ...current, body: e.target.value }))} /></div>
            </>}
            <div className="decision-actions">
              {!active && !signoff.closed && <button className="button primary" type="button" onClick={() => setOpen(true)}><PenLine size={17} /> Connect to sign</button>}
              {active && !isAuthor && !signoff.closed && !mine && <>
                <button className="button primary" type="button" disabled={!match || holder === false}
                  onClick={() => act({ functionName: 'cosign', args: [id] }, 'Sign this text', 'Record your Agent ID signature on this exact text.')}>
                  <PenLine size={17} /> Sign this text</button>
                {!match && <p className="hint">Open the full link or paste the matching text to sign.</p>}
                {holder === false && <p className="hint">This wallet doesn’t hold an Agent ID. Claim one in the Binance App: Wallet → Agent ID.</p>}
              </>}
              {active && mine > 0 && <>
                <p className="info success"><Check size={17} /> You signed on {displayDate(mine)}.</p>
                {!signoff.closed && <button className="text-button danger" type="button"
                  onClick={() => act({ functionName: 'withdrawSignature', args: [id] }, 'Withdraw signature', 'Remove your signature while the sign-off is open.')}>Withdraw my signature</button>}
              </>}
              {isAuthor && !signoff.closed && <button className="text-button danger" type="button"
                onClick={() => act({ functionName: 'close', args: [id] }, 'Close sign-off', 'Stop accepting signatures. Existing signatures stay final.')}>Close sign-off</button>}
            </div>
          </section>
          <section className="panel form-panel">
            <h2><Users size={20} /> Signers</h2>
            {signers.length === 0 ? <p className="hint">No signatures yet. Share the link to collect the first one.</p> : <dl className="receipt-meta">
              {signers.map(signer => <div key={signer.address}>
                <dt>{displayDate(signer.signedAt)}</dt>
                <dd><ExplorerLink value={signer.address}>{sameAddress(signer.address, account) ? 'You · ' : ''}{shortAddress(signer.address)}</ExplorerLink></dd>
              </div>)}
            </dl>}
            {next > 0n && <button className="button secondary more" type="button" onClick={more}>Load more</button>}
          </section>
          <form className="panel form-panel" onSubmit={verify}>
            <div className="field-row"><h2><Fingerprint size={20} /> Verify text</h2>
              <Upload onText={text => { setCandidate(text); setResult(undefined) }} onError={setError} /></div>
            <div className="field"><label htmlFor="signoff-candidate">Published text</label>
              <textarea id="signoff-candidate" value={candidate} rows={5} placeholder="Paste the text exactly as published."
                onChange={e => { setCandidate(e.target.value); setResult(undefined) }} /></div>
            <button type="submit" className="button primary">Check text</button>
            {result && <p role="status" className={'info ' + (result === 'match' ? 'success' : 'mismatch')}>
              {result === 'match' ? <><Check size={17} /> This text matches. {signoff.signatures} Agent ID {signoff.signatures === 1 ? 'holder' : 'holders'} signed it.</>
                : <><X size={17} /> This text does not match.</>}</p>}
          </form>
        </div>
        <aside className="sidebar">
          <dl className="receipt-meta">
            <div><dt>Author</dt><dd><ExplorerLink value={signoff.author}>{shortAddress(signoff.author)}</ExplorerLink></dd></div>
            <div><dt>Signatures</dt><dd>{signoff.signatures}</dd></div>
            {signoff.closed && <div><dt>Closed</dt><dd>{displayDate(signoff.closedAt)}</dd></div>}
            <div><dt>Contract</dt><dd><ExplorerLink value={signoffDeployment!}>{shortAddress(signoffDeployment!)}</ExplorerLink></dd></div>
            <div><dt>Fingerprint</dt><dd className="fingerprint">{signoff.digest}</dd></div>
          </dl>
          <div className="aside-share">
            <h3><Link2 size={17} /> Share</h3>
            {share ? <><CopyButton value={share} label="Copy sign-off link" />
              <p className="hint">The link carries the text, so anyone can read and sign it.</p></>
              : <CopyButton value={bare} label="Copy public link" />}
          </div>
          <AgentWalletNote />
        </aside>
      </div>
    </>}
  </section>
}
