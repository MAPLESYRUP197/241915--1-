// Reusable labelled input. Everything it needs comes in through props.
export default function Field({ label, type = 'text', value, onChange, ...rest }) {
  return (
    <label style={{ display: 'block', marginBottom: 12 }}>
      {label}
      <input
        type={type}
        value={value}
        onChange={onChange}
        style={{ display: 'block', width: '100%', padding: 8 }}
        {...rest}
      />
    </label>
  );
}