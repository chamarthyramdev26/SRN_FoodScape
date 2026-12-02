export function Card({ children, className = '', hover = false, padding = 'p-5', ...props }) {
  return (
    <div
      className={[
        'rounded-2xl bg-white border border-[#171717]/8 srn-card-shadow',
        hover ? 'srn-card-shadow-hover' : '',
        padding,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}
