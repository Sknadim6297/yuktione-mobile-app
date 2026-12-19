import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  clearSetupDraft,
  loadSetupDraft,
  saveSetupDraft,
} from '@/features/professional/setup/draftStore';
import {
  emptySetupValues,
  type ProfessionalSetupDraft,
} from '@/features/professional/setup/schema';
import { peekVerifiedProfessionalEmail } from '@/features/professional/setup/verifiedEmailStore';

type SetupFormContextValue = {
  values: ProfessionalSetupDraft;
  emailReadyForSetup: boolean;
  hydrated: boolean;
  updateValues: (patch: Partial<ProfessionalSetupDraft>) => void;
  setEmailFromOtpFlow: (email: string) => void;
  reset: () => void;
};

const SetupFormContext = createContext<SetupFormContextValue | null>(null);

export function SetupFormProvider({ children }: { children: ReactNode }) {
  const [values, setValues] = useState<ProfessionalSetupDraft>(emptySetupValues);
  const [emailReadyForSetup, setEmailReadyForSetup] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    void loadSetupDraft().then((draft) => {
      if (!active) return;
      const verified = peekVerifiedProfessionalEmail();
      if (draft) {
        setValues({
          ...draft,
          email: verified || draft.email,
        });
        setEmailReadyForSetup(Boolean(verified || draft.email));
      } else if (verified) {
        setValues((current) => ({ ...current, email: verified }));
        setEmailReadyForSetup(true);
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void saveSetupDraft(values);
  }, [hydrated, values]);

  const updateValues = useCallback((patch: Partial<ProfessionalSetupDraft>) => {
    setValues((current) => ({ ...current, ...patch }));
  }, []);

  const setEmailFromOtpFlow = useCallback((email: string) => {
    setValues((current) => ({ ...current, email }));
    setEmailReadyForSetup(true);
  }, []);

  const reset = useCallback(() => {
    setValues(emptySetupValues);
    setEmailReadyForSetup(false);
    void clearSetupDraft();
  }, []);

  const value = useMemo(
    () => ({
      values,
      emailReadyForSetup,
      hydrated,
      updateValues,
      setEmailFromOtpFlow,
      reset,
    }),
    [values, emailReadyForSetup, hydrated, updateValues, setEmailFromOtpFlow, reset],
  );

  return <SetupFormContext.Provider value={value}>{children}</SetupFormContext.Provider>;
}

export function useSetupForm() {
  const context = useContext(SetupFormContext);
  if (!context) {
    throw new Error('useSetupForm must be used within SetupFormProvider');
  }
  return context;
}
