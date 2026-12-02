"use client";

import { useEffect, useState } from "react";
import ClientOnboardingForm from "@/app/components/ClientOnboardingForm";
import ServiceSelection from "@/app/components/ServiceSelection";
import SimpleOnboardingForm from "@/app/components/SimpleOnboardingForm";
import TaxEnquiryForm from "@/app/components/TaxEnquiryForm";

export default function OnboardingPage({ hideHeader }: { hideHeader?: boolean } = {}) {
  const [selectedService, setSelectedService] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const service = params.get("service")?.trim().toLowerCase();
    if (service && ["tax", "insurance", "accounting", "advisory"].includes(service)) {
      setSelectedService(service);
      return;
    }
    if (params.get("ref")) {
      setSelectedService("tax");
    }
  }, []);

  const handleServiceSelect = (serviceId: string) => {
    setSelectedService(serviceId);
  };

  const handleBack = () => {
    setSelectedService(null);
  };

  return (
    <div className="w-full pt-2 pb-2 sm:pt-4 sm:pb-4">
      {!selectedService && (
        <ServiceSelection onSelect={handleServiceSelect} hideHeader={hideHeader} />
      )}

      {selectedService === "accounting" && (
        <ClientOnboardingForm onBack={handleBack} />
      )}

      {/* TTTFG-5925: Tax has its own five-step enquiry; Insurance and Advisory keep the simple form. */}
      {selectedService === "tax" && (
        <TaxEnquiryForm onBack={handleBack} />
      )}

      {selectedService && selectedService !== "accounting" && selectedService !== "tax" && (
        <SimpleOnboardingForm serviceType={selectedService} onBack={handleBack} />
      )}
    </div>
  );
}
