import { useState, useId, forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';

export interface GlassInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon?: ReactNode;
  rightElement?: ReactNode;
  containerClassName?: string;
  error?: string;
}

export const GlassInput = forwardRef<HTMLInputElement, GlassInputProps>(
  (
    {
      label,
      icon,
      rightElement,
      containerClassName = '',
      className = '',
      type = 'text',
      value,
      defaultValue,
      onChange,
      onFocus,
      onBlur,
      required,
      disabled,
      error,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = props.id || generatedId;
    const [isFocused, setIsFocused] = useState(false);

    // Determina si el label debe flotar
    const hasValue = value !== undefined ? Boolean(String(value).length > 0) : false;
    const isAlwaysFloating = type === 'date' || type === 'time' || type === 'datetime-local';
    const isFloating = isFocused || hasValue || isAlwaysFloating;

    return (
      <div className={`space-y-1 ${containerClassName}`}>
        <div
          className={`group relative rounded-xl border transition-all duration-200 ease-out
            bg-white/[0.03] backdrop-blur-md overflow-hidden
            ${
              error
                ? 'border-red-500/50 ring-1 ring-red-500/20'
                : isFocused
                  ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/20 bg-white/[0.05] shadow-lg shadow-[#D4AF37]/5'
                  : 'border-white/12 hover:border-white/25 hover:bg-white/[0.04]'
            }
            ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
          `}
        >
          {/* Brillo sutil de cristal superior */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          {/* Ícono a la izquierda opcional */}
          {icon && (
            <div
              className={`absolute left-3.5 transition-colors duration-200 pointer-events-none ${
                isFloating ? 'top-4' : 'top-3.5'
              } ${isFocused ? 'text-[#D4AF37]' : 'text-[#A69F92]'}`}
            >
              {icon}
            </div>
          )}

          {/* Campo de entrada */}
          <input
            ref={ref}
            id={inputId}
            type={type}
            value={value}
            defaultValue={defaultValue}
            disabled={disabled}
            required={required}
            onChange={onChange}
            onFocus={(e) => {
              setIsFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setIsFocused(false);
              onBlur?.(e);
            }}
            placeholder={isAlwaysFloating ? undefined : ' '}
            className={`w-full bg-transparent text-sm text-[#F7F5F0] placeholder-transparent focus:outline-none transition-all duration-200
              ${icon ? 'pl-11' : 'pl-4'}
              ${rightElement ? 'pr-11' : 'pr-4'}
              ${isAlwaysFloating ? 'pt-5 pb-1.5' : isFloating ? 'pt-5 pb-1.5' : 'py-3.5'}
              ${className}
            `}
            {...props}
          />

          {/* Etiqueta flotante con animación smooth */}
          <label
            htmlFor={inputId}
            className={`pointer-events-none absolute transition-all duration-200 ease-out select-none
              ${icon ? 'left-11' : 'left-4'}
              ${
                isFloating
                  ? 'top-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37]'
                  : 'top-3.5 text-sm font-normal tracking-normal text-[#A69F92]'
              }
              ${error ? 'text-red-400' : ''}
            `}
          >
            {label}
            {required && <span className="ml-0.5 text-amber-400">*</span>}
          </label>

          {/* Elemento a la derecha (botón, toggle de contraseña o ícono) */}
          {rightElement && (
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center">
              {rightElement}
            </div>
          )}
        </div>

        {error && <p className="text-[11px] text-red-400 pl-1">{error}</p>}
      </div>
    );
  },
);

GlassInput.displayName = 'GlassInput';

export interface GlassTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  containerClassName?: string;
  error?: string;
}

export const GlassTextarea = forwardRef<HTMLTextAreaElement, GlassTextareaProps>(
  (
    {
      label,
      containerClassName = '',
      className = '',
      value,
      defaultValue,
      onChange,
      onFocus,
      onBlur,
      required,
      disabled,
      error,
      rows = 2,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = props.id || generatedId;
    const [isFocused, setIsFocused] = useState(false);

    const hasValue = value !== undefined ? Boolean(String(value).length > 0) : false;
    const isFloating = isFocused || hasValue;

    return (
      <div className={`space-y-1 ${containerClassName}`}>
        <div
          className={`group relative rounded-xl border transition-all duration-200 ease-out
            bg-white/[0.03] backdrop-blur-md overflow-hidden
            ${
              error
                ? 'border-red-500/50 ring-1 ring-red-500/20'
                : isFocused
                  ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/20 bg-white/[0.05] shadow-lg shadow-[#D4AF37]/5'
                  : 'border-white/12 hover:border-white/25 hover:bg-white/[0.04]'
            }
            ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
          `}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          <textarea
            ref={ref}
            id={inputId}
            value={value}
            defaultValue={defaultValue}
            disabled={disabled}
            required={required}
            rows={rows}
            onChange={onChange}
            onFocus={(e) => {
              setIsFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setIsFocused(false);
              onBlur?.(e);
            }}
            placeholder=" "
            className={`w-full bg-transparent text-sm text-[#F7F5F0] placeholder-transparent focus:outline-none transition-all duration-200
              px-4 pt-5 pb-2 resize-none
              ${className}
            `}
            {...props}
          />

          <label
            htmlFor={inputId}
            className={`pointer-events-none absolute left-4 transition-all duration-200 ease-out select-none
              ${
                isFloating
                  ? 'top-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37]'
                  : 'top-3.5 text-sm font-normal tracking-normal text-[#A69F92]'
              }
              ${error ? 'text-red-400' : ''}
            `}
          >
            {label}
            {required && <span className="ml-0.5 text-amber-400">*</span>}
          </label>
        </div>

        {error && <p className="text-[11px] text-red-400 pl-1">{error}</p>}
      </div>
    );
  },
);

GlassTextarea.displayName = 'GlassTextarea';
