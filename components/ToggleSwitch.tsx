// FIX: Provide implementation for the ToggleSwitch component.
import React from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ checked, onChange, label, disabled = false }) => {
  const handleToggle = () => {
    if (!disabled) {
      onChange(!checked);
    }
  };

  const switchClasses = `
    relative inline-flex items-center h-6 rounded-full w-11 transition-colors duration-200
    ${checked ? 'bg-brand-purple' : 'bg-light-bg-secondary dark:bg-dark-border'}
    ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}
  `;

  const knobClasses = `
    inline-block w-4 h-4 transform bg-white rounded-full transition-transform duration-200
    ${checked ? 'translate-x-6' : 'translate-x-1'}
  `;

  return (
    <label className="flex items-center cursor-pointer">
      <div className={switchClasses} onClick={handleToggle}>
        <span className={knobClasses} />
      </div>
      {label && <span className={`ml-3 text-sm font-medium ${disabled ? 'text-light-text-secondary/50 dark:text-dark-text-secondary/50' : 'text-light-text-primary dark:text-dark-text-primary'}`}>{label}</span>}
    </label>
  );
};

export default ToggleSwitch;