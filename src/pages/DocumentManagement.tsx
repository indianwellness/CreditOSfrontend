import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent
} from 'react'

import AdminDocuments from './AdminDocuments'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000'

const DOCUMENT_TYPES = [
  'Annual Report',
  'Income Tax Return (ITR)',
  'Bank Statement',
  'Sanction Letter',
  'Provisional Financials',
  'Estimated Financials',
  'Projected Financials',
  'Net Worth Statements',
  'Financial Statements',
  'Sales Tax / Income Tax Assessment Orders',
  'Memorandum and Articles of Association',
  'Certificate of Incorporation',
  'GST Return',
  'Business PAN Card',
  'PAN of Promoters / Directors / Partners',
  'Residence Address Proof',
  'Udyog Aadhaar Number',
  'MSME Registration Number and Certificate',
  'RC of Establishment',
  'Project Report',
  'Tally – Master File',
  'Tally – Transaction File'
]

type DocumentItem = {
  id: string
  type: string
  period: string
  file: File
  date: string
}

const wine = '#8E2A4D'

/* =====================================
   USER DOCUMENT MANAGEMENT
===================================== */

function UserDocumentManagement() {
  const fileInput = useRef<HTMLInputElement>(null)

  const [documentType, setDocumentType] =
    useState('')

  const [period, setPeriod] = useState('')

  const [selectedFile, setSelectedFile] =
    useState<File | null>(null)

  const [documents, setDocuments] =
    useState<DocumentItem[]>([])

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)

  const handleFile = (file?: File) => {
    if (!file) return

    const extension = file.name
      .split('.')
      .pop()
      ?.toLowerCase()

    const allowed = [
      'pdf',
      'xml',
      'xlsx',
      'xls',
      'doc',
      'docx',
      'jpg',
      'jpeg',
      'png'
    ]

    if (
      !extension ||
      !allowed.includes(extension)
    ) {
      setError('Unsupported file format.')
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Maximum file size is 10 MB.')
      return
    }

    setError('')
    setSelectedFile(file)
  }

  const handleDrop = (
    e: DragEvent<HTMLDivElement>
  ) => {
    e.preventDefault()
    setDragging(false)
    handleFile(e.dataTransfer.files[0])
  }

  const handleUpload = (e: FormEvent) => {
    e.preventDefault()
    setMessage('')

    if (!documentType || !selectedFile) {
      setError(
        'Select a document type and file.'
      )
      return
    }

    const newDocument: DocumentItem = {
      id: crypto.randomUUID(),
      type: documentType,
      period: period || 'Not specified',
      file: selectedFile,
      date: new Date().toLocaleDateString('en-IN')
    }

    setDocuments(prev => [
      newDocument,
      ...prev
    ])

    setDocumentType('')
    setPeriod('')
    setSelectedFile(null)
    setError('')
    setMessage('Document added successfully.')

    if (fileInput.current) {
      fileInput.current.value = ''
    }
  }

  const openFile = (
    item: DocumentItem,
    download = false
  ) => {
    const url = URL.createObjectURL(item.file)

    const link = document.createElement('a')
    link.href = url

    if (download) {
      link.download = item.file.name
    } else {
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
    }

    document.body.appendChild(link)
    link.click()
    link.remove()

    window.setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 60000)
  }

  const deleteDocument = (id: string) => {
    if (
      !window.confirm('Delete this document?')
    ) {
      return
    }

    setDocuments(prev =>
      prev.filter(item => item.id !== id)
    )

    setMessage('Document removed.')
  }

  const formatSize = (size: number) => {
    if (size < 1024) {
      return `${size} B`
    }

    if (size < 1024 * 1024) {
      return `${(size / 1024).toFixed(1)} KB`
    }

    return `${(
      size / (1024 * 1024)
    ).toFixed(2)} MB`
  }

  return (
    <div className="documents-page">

      <style>{`

        .documents-page {
          max-width: 1200px;
          margin: 0 auto;
          padding: 48px 24px 80px;
          color: #18212F;
        }

        .documents-page * {
          box-sizing: border-box;
        }

        .doc-heading {
          margin-bottom: 30px;
        }

        .doc-heading h1 {
          font-size: 36px;
          margin: 0 0 8px;
        }

        .doc-heading p {
          color: #64748B;
          margin: 0;
        }

        .doc-card {
          background: #FFFFFF;
          border: 1px solid #E4E7EC;
          border-radius: 14px;
          padding: 24px;
          margin-bottom: 24px;
        }

        .doc-card h2 {
          font-size: 22px;
          margin: 0 0 6px;
        }

        .doc-sub {
          color: #64748B;
          font-size: 14px;
          margin: 0 0 22px;
        }

        .doc-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          margin-bottom: 20px;
        }

        .doc-field {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .doc-field label {
          font-size: 14px;
          font-weight: 600;
        }

        .doc-field input,
        .doc-field select {
          width: 100%;
          padding: 12px;
          border: 1px solid #CBD5E1;
          border-radius: 8px;
          background: #FFFFFF;
          color: #18212F;
          font: inherit;
          font-size: 14px;
        }

        .doc-field input:focus,
        .doc-field select:focus {
          outline: none;
          border-color: #8E2A4D;
        }

        .doc-drop {
          border: 2px dashed #D4A8B8;
          border-radius: 12px;
          background: #FBF6F8;
          padding: 34px 20px;
          text-align: center;
          cursor: pointer;
          transition: 0.2s;
        }

        .doc-drop:hover,
        .doc-drop.dragging {
          border-color: #8E2A4D;
          background: #F6E9EE;
        }

        .doc-drop svg {
          color: #8E2A4D;
          margin-bottom: 10px;
        }

        .doc-drop strong {
          display: block;
          margin-bottom: 8px;
        }

        .doc-drop small {
          display: block;
          color: #64748B;
          margin-top: 8px;
        }

        .doc-selected {
          color: #8E2A4D;
          font-weight: 600;
          overflow-wrap: anywhere;
        }

        .doc-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 12px;
          margin-top: 20px;
        }

        .doc-btn {
          border: none;
          border-radius: 8px;
          padding: 11px 20px;
          background: #8E2A4D;
          color: #FFFFFF;
          cursor: pointer;
          font: inherit;
          font-weight: 600;
        }

        .doc-btn:hover {
          background: #74203E;
        }

        .doc-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .doc-link {
          background: none;
          border: none;
          padding: 4px;
          color: #8E2A4D;
          cursor: pointer;
          font: inherit;
          font-size: 13px;
          font-weight: 600;
        }

        .doc-link:hover {
          text-decoration: underline;
        }

        .doc-danger {
          color: #B42318;
        }

        .doc-table-wrap {
          overflow-x: auto;
        }

        .doc-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 14px;
        }

        .doc-table th {
          background: #F8F9FB;
          color: #475569;
          font-weight: 600;
          white-space: nowrap;
        }

        .doc-table th,
        .doc-table td {
          padding: 14px 12px;
          border-bottom: 1px solid #E4E7EC;
        }

        .doc-filename {
          font-weight: 600;
          overflow-wrap: anywhere;
        }

        .doc-meta {
          display: block;
          color: #64748B;
          font-size: 12px;
          margin-top: 4px;
        }

        .doc-status {
          display: inline-block;
          background: #F3E7EC;
          color: #8E2A4D;
          padding: 5px 10px;
          border-radius: 20px;
          font-size: 12px;
          white-space: nowrap;
        }

        .doc-empty {
          text-align: center;
          padding: 45px 20px;
          color: #64748B;
        }

        .doc-message {
          margin-top: 14px;
          color: #8E2A4D;
          font-size: 14px;
        }

        .doc-error {
          margin-top: 14px;
          color: #B42318;
          font-size: 14px;
        }

        @media (max-width: 700px) {
          .documents-page {
            padding: 30px 16px 60px;
          }

          .doc-heading h1 {
            font-size: 28px;
          }

          .doc-card {
            padding: 18px;
          }

          .doc-grid {
            grid-template-columns: 1fr;
          }
        }

      `}</style>

      <div className="doc-heading">
        <h1>Document Management</h1>

        <p>
          Upload, organise and manage your
          business documents.
        </p>
      </div>

      <div className="doc-card">

        <h2>Upload Documents</h2>

        <p className="doc-sub">
          Select a document type and upload
          your file.
        </p>

        <form onSubmit={handleUpload}>

          <div className="doc-grid">

            <div className="doc-field">

              <label htmlFor="doc-category">
                Category
              </label>

              <input
                id="doc-category"
                value="Business Documents"
                readOnly
              />

            </div>

            <div className="doc-field">

              <label htmlFor="doc-type">
                Document Type *
              </label>

              <select
                id="doc-type"
                value={documentType}
                onChange={e => {
                  setDocumentType(
                    e.target.value
                  )
                  setError('')
                }}
                required
              >

                <option value="">
                  Select document type
                </option>

                {DOCUMENT_TYPES.map(type => (
                  <option
                    key={type}
                    value={type}
                  >
                    {type}
                  </option>
                ))}

              </select>

            </div>

            <div className="doc-field">

              <label htmlFor="doc-period">
                Financial Year / Period
                (Optional)
              </label>

              <input
                id="doc-period"
                placeholder="e.g. FY 2025-26 / April 2026"
                value={period}
                onChange={e =>
                  setPeriod(e.target.value)
                }
              />

            </div>

          </div>

          <input
            ref={fileInput}
            id="doc-file"
            type="file"
            hidden
            accept=".pdf,.xml,.xlsx,.xls,.doc,.docx,.jpg,.jpeg,.png"
            onChange={(
              e: ChangeEvent<HTMLInputElement>
            ) => {
              handleFile(e.target.files?.[0])
            }}
          />

          <div
            className={`doc-drop${
              dragging ? ' dragging' : ''
            }`}
            role="button"
            tabIndex={0}
            onClick={() =>
              fileInput.current?.click()
            }
            onKeyDown={e => {
              if (
                e.key === 'Enter' ||
                e.key === ' '
              ) {
                e.preventDefault()
                fileInput.current?.click()
              }
            }}
            onDragOver={e => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() =>
              setDragging(false)
            }
            onDrop={handleDrop}
          >

            <svg
              width="38"
              height="38"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 16V4" />
              <path d="m7 9 5-5 5 5" />
              <path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
            </svg>

            {selectedFile ? (

              <>
                <strong className="doc-selected">
                  {selectedFile.name}
                </strong>

                <small>
                  {formatSize(selectedFile.size)}
                  {' · Click to change'}
                </small>
              </>

            ) : (

              <>
                <strong>
                  Drag and drop your file here
                </strong>

                <span>
                  or{' '}

                  <b style={{ color: wine }}>
                    Browse Files
                  </b>
                </span>

                <small>
                  PDF, XML, Excel, Word,
                  JPG, PNG · Maximum 10 MB
                </small>
              </>

            )}

          </div>

          {error && (
            <div
              className="doc-error"
              role="alert"
            >
              {error}
            </div>
          )}

          {message && (
            <div
              className="doc-message"
              role="status"
            >
              {message}
            </div>
          )}

          <div className="doc-actions">

            {selectedFile && (
              <button
                type="button"
                className="doc-link"
                onClick={() => {
                  setSelectedFile(null)
                  setError('')

                  if (fileInput.current) {
                    fileInput.current.value = ''
                  }
                }}
              >
                Clear
              </button>
            )}

            <button
              type="submit"
              className="doc-btn"
              disabled={
                !selectedFile ||
                !documentType
              }
            >
              Upload Document
            </button>

          </div>

        </form>

      </div>

      <div className="doc-card">

        <h2>My Documents</h2>

        <p className="doc-sub">
          {documents.length} document(s)
          added in this session
        </p>

        {documents.length === 0 ? (

          <div className="doc-empty">

            <svg
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#8E2A4D"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6" />
              <path d="M8 13h8M8 17h8" />
            </svg>

            <h3>No documents yet</h3>

            <p>
              Your added documents will
              appear here.
            </p>

          </div>

        ) : (

          <div className="doc-table-wrap">

            <table className="doc-table">

              <thead>
                <tr>
                  <th>Document</th>
                  <th>Type</th>
                  <th>Period</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>

                {documents.map(item => (

                  <tr key={item.id}>

                    <td>

                      <span className="doc-filename">
                        {item.file.name}
                      </span>

                      <span className="doc-meta">
                        {formatSize(
                          item.file.size
                        )}
                      </span>

                    </td>

                    <td>{item.type}</td>

                    <td>{item.period}</td>

                    <td>{item.date}</td>

                    <td>

                      <span className="doc-status">
                        Added
                      </span>

                    </td>

                    <td>

                      <button
                        type="button"
                        className="doc-link"
                        onClick={() =>
                          openFile(item)
                        }
                      >
                        View
                      </button>

                      <button
                        type="button"
                        className="doc-link"
                        onClick={() =>
                          openFile(item, true)
                        }
                      >
                        Download
                      </button>

                      <button
                        type="button"
                        className="doc-link doc-danger"
                        onClick={() =>
                          deleteDocument(item.id)
                        }
                      >
                        Delete
                      </button>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </div>

    </div>
  )
}

/* =====================================
   MAIN DOCUMENT MANAGEMENT PAGE
   ROLE-BASED RENDERING
===================================== */

export default function DocumentManagement() {
  const [role, setRole] =
    useState<string | null>(null)

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState('')

  useEffect(() => {
    const controller = new AbortController()

    const fetchRole = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/auth/me`,
          {
            method: 'GET',
            credentials: 'include',
            signal: controller.signal
          }
        )

        if (!response.ok) {
          throw new Error(
            'Unable to retrieve your account.'
          )
        }

        const data = await response.json()

        if (!data.user?.role) {
          throw new Error(
            'Account role not found.'
          )
        }

        setRole(data.user.role)

      } catch (err) {

        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load document access.'
          )
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false)
        }

      }
    }

    fetchRole()

    return () => controller.abort()
  }, [])

  if (loading) {
    return (
      <div
        style={{
          padding: '48px 24px',
          textAlign: 'center',
          color: '#8E2A4D'
        }}
      >
        Loading documents...
      </div>
    )
  }

  if (error) {
    return (
      <div
        style={{
          padding: '48px 24px',
          textAlign: 'center',
          color: '#B42318'
        }}
      >
        {error}
      </div>
    )
  }

  /* ADMIN VIEW */

  if (role === 'admin') {
    return <AdminDocuments />
  }

  /* NORMAL USER / CA VIEW */

  if (role === 'user') {
    return <UserDocumentManagement />
  }

  /* UNKNOWN ROLE */

  return (
    <div
      style={{
        padding: '48px 24px',
        textAlign: 'center'
      }}
    >
      You do not have access to this page.
    </div>
  )
}