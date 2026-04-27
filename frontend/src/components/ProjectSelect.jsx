export default function ProjectSelect({ value, onChange, projects, className = '', required = false }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      required={required}
      className={`bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-vault-500 ${className}`}
    >
      <option value="">— Select project —</option>
      {projects.map(p => (
        <option key={p.id} value={p.name}>{p.name}</option>
      ))}
    </select>
  )
}
