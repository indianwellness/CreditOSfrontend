import { useState } from 'react'

type Category = {
  id: number
  name: string
}

type DocumentType = {
  id: number
  name: string
  categoryId: number
}

const initialTypes = [
  'Annual Report',
  'ITR',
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
  'PAN of Promoters / Directors / Partners / Proprietor',
  'Residence Address Proof',
  'Udyog Aadhaar Number',
  'MSME Registration Number and Certificate',
  'RC of Establishment',
  'Project Report',
  'Tally – Master File',
  'Tally – Transaction File'
]

export default function AdminDocuments() {
  const [categories, setCategories] = useState<Category[]>([
    { id: 1, name: 'Business Documents' }
  ])

  const [types, setTypes] = useState<DocumentType[]>(
    initialTypes.map((name, index) => ({
      id: index + 1,
      name,
      categoryId: 1
    }))
  )

  const [categoryName, setCategoryName] = useState('')
  const [typeName, setTypeName] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(1)

  const [editingCategory, setEditingCategory] =
    useState<number | null>(null)

  const [editingType, setEditingType] =
    useState<number | null>(null)

  const addCategory = () => {
    const name = categoryName.trim()

    if (!name) return alert('Enter category name')

    if (
      categories.some(
        c =>
          c.id !== editingCategory &&
          c.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      return alert('Category already exists')
    }

    if (editingCategory !== null) {
      setCategories(prev =>
        prev.map(c =>
          c.id === editingCategory ? { ...c, name } : c
        )
      )
    } else {
      setCategories(prev => [
        ...prev,
        { id: Date.now(), name }
      ])
    }

    setCategoryName('')
    setEditingCategory(null)
  }

  const addType = () => {
    const name = typeName.trim()

    if (!name) return alert('Enter document type')

    if (!categories.some(c => c.id === selectedCategory)) {
      return alert('Select a valid category')
    }

    if (
      types.some(
        t =>
          t.id !== editingType &&
          t.categoryId === selectedCategory &&
          t.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      return alert('Document type already exists')
    }

    if (editingType !== null) {
      setTypes(prev =>
        prev.map(t =>
          t.id === editingType
            ? { ...t, name, categoryId: selectedCategory }
            : t
        )
      )
    } else {
      setTypes(prev => [
        ...prev,
        {
          id: Date.now(),
          name,
          categoryId: selectedCategory
        }
      ])
    }

    setTypeName('')
    setEditingType(null)
  }

  const deleteCategory = (id: number) => {
    if (
      types.some(t => t.categoryId === id)
    ) {
      return alert(
        'First move or delete the document types under this category.'
      )
    }

    if (!window.confirm('Delete this category?')) return

    const remaining = categories.filter(c => c.id !== id)

    setCategories(remaining)

    if (selectedCategory === id) {
      setSelectedCategory(remaining[0]?.id ?? 0)
    }
  }

  const deleteType = (id: number) => {
    if (!window.confirm('Delete this document type?')) return

    setTypes(prev => prev.filter(t => t.id !== id))
  }

  const categoryOf = (id: number) =>
    categories.find(c => c.id === id)?.name || '-'

  return (
    <div className="admin-documents">
      <style>{`
        .admin-documents {
          max-width: 1200px;
          margin: 0 auto;
          padding: 36px 24px;
          color: #18212F;
        }

        .admin-documents * {
          box-sizing: border-box;
        }

        .admin-documents h1 {
          font-size: 32px;
          margin: 0 0 8px;
        }

        .admin-documents p {
          color: #667085;
          margin: 0 0 26px;
        }

        .admin-documents .summary {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 18px;
          margin-bottom: 24px;
        }

        .admin-documents .panel,
        .admin-documents .summary-card {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 14px;
          padding: 22px;
          margin-bottom: 20px;
        }

        .admin-documents .summary-card {
          margin-bottom: 0;
        }

        .admin-documents .summary-card span {
          color: #667085;
        }

        .admin-documents .summary-card h2 {
          color: #8E2A4D;
          font-size: 30px;
          margin: 8px 0 0;
        }

        .admin-documents h3 {
          margin: 0 0 18px;
          font-size: 20px;
        }

        .admin-documents .fields {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 20px;
        }

        .admin-documents input,
        .admin-documents select {
          flex: 1;
          min-width: 180px;
          padding: 12px;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          font: inherit;
          background: white;
        }

        .admin-documents button {
          cursor: pointer;
          font: inherit;
          border-radius: 8px;
          padding: 10px 16px;
        }

        .admin-documents .primary {
          background: #8E2A4D;
          border: 1px solid #8E2A4D;
          color: white;
        }

        .admin-documents .primary:hover {
          background: #72213e;
        }

        .admin-documents .secondary {
          background: white;
          border: 1px solid #d1d5db;
          color: #18212F;
        }

        .admin-documents .danger {
          background: white;
          border: 1px solid #fecaca;
          color: #b91c1c;
        }

        .admin-documents .table-wrap {
          overflow-x: auto;
        }

        .admin-documents table {
          width: 100%;
          border-collapse: collapse;
        }

        .admin-documents th,
        .admin-documents td {
          text-align: left;
          padding: 14px 10px;
          border-bottom: 1px solid #e5e7eb;
        }

        .admin-documents th {
          background: #f9fafb;
          font-size: 14px;
        }

        .admin-documents .actions {
          display: flex;
          gap: 8px;
        }

        @media (max-width: 650px) {
          .admin-documents .summary {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <h1>Document Configuration</h1>

      <p>
        Manage document categories and document types available
        to registered users.
      </p>

      <div className="summary">
        <div className="summary-card">
          <span>Total Categories</span>
          <h2>{categories.length}</h2>
        </div>

        <div className="summary-card">
          <span>Total Document Types</span>
          <h2>{types.length}</h2>
        </div>
      </div>

      {/* CATEGORY MANAGEMENT */}

      <div className="panel">
        <h3>Manage Categories</h3>

        <div className="fields">
          <input
            placeholder="Enter category name"
            value={categoryName}
            onChange={e => setCategoryName(e.target.value)}
          />

          <button className="primary" onClick={addCategory}>
            {editingCategory !== null
              ? 'Update Category'
              : '+ Add Category'}
          </button>

          {editingCategory !== null && (
            <button
              className="secondary"
              onClick={() => {
                setEditingCategory(null)
                setCategoryName('')
              }}
            >
              Cancel
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Category Name</th>
                <th>Document Types</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {categories.map(category => (
                <tr key={category.id}>
                  <td>{category.name}</td>

                  <td>
                    {
                      types.filter(
                        t => t.categoryId === category.id
                      ).length
                    }
                  </td>

                  <td>
                    <div className="actions">
                      <button
                        className="secondary"
                        onClick={() => {
                          setEditingCategory(category.id)
                          setCategoryName(category.name)
                        }}
                      >
                        Edit
                      </button>

                      <button
                        className="danger"
                        onClick={() =>
                          deleteCategory(category.id)
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {categories.length === 0 && (
                <tr>
                  <td colSpan={3}>No categories available.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DOCUMENT TYPE MANAGEMENT */}

      <div className="panel">
        <h3>Manage Document Types</h3>

        <div className="fields">
          <select
            value={selectedCategory}
            onChange={e =>
              setSelectedCategory(Number(e.target.value))
            }
          >
            {categories.map(category => (
              <option
                key={category.id}
                value={category.id}
              >
                {category.name}
              </option>
            ))}
          </select>

          <input
            placeholder="Enter document type"
            value={typeName}
            onChange={e => setTypeName(e.target.value)}
          />

          <button className="primary" onClick={addType}>
            {editingType !== null
              ? 'Update Type'
              : '+ Add Document Type'}
          </button>

          {editingType !== null && (
            <button
              className="secondary"
              onClick={() => {
                setEditingType(null)
                setTypeName('')
              }}
            >
              Cancel
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No.</th>
                <th>Document Type</th>
                <th>Category</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {types.map((type, index) => (
                <tr key={type.id}>
                  <td>{index + 1}</td>

                  <td>{type.name}</td>

                  <td>{categoryOf(type.categoryId)}</td>

                  <td>
                    <div className="actions">
                      <button
                        className="secondary"
                        onClick={() => {
                          setEditingType(type.id)
                          setTypeName(type.name)
                          setSelectedCategory(
                            type.categoryId
                          )
                        }}
                      >
                        Edit
                      </button>

                      <button
                        className="danger"
                        onClick={() =>
                          deleteType(type.id)
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {types.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    No document types available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}