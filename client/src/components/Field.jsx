// Reusable labelled form control. It is an <input> by default;
// use as="select" or as="textarea" for the other kinds. Everything comes in as props.
export default function Field({ label, as: Control = 'input', children, ...rest }) {
  return (
    <label>
      {label}
      <Control {...rest}>{children}</Control>
    </label>
  );
}