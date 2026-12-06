"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { PlateBorderFrame } from "@/components/order/PlateBorderFrame";
import { PlateRegistration } from "@/components/order/PlateRegistration";
import { RoadLegalMarkings } from "@/components/order/RoadLegalMarkings";
import { clampLogoPosition, fitLogoVisualSize, getLogoAspectRatio, scaleLogoVisualSize } from "@/lib/logoLayout";
import { getPlateGeometry } from "@/lib/plateGeometry";
import { getCountryFlagDefinition, getLogoDefinition } from "@/lib/productCatalog";
import { splitRegistration, type FlagPlacement } from "@/lib/registrationLayout";
import type { LogoPosition, PlateConfiguration } from "@/types/order";

function getSloganFontClass(font: PlateConfiguration["sloganFont"]) {
  if (font === "The Boss") return "plate-slogan-font-boss";
  if (font === "The Scribbler") return "plate-slogan-font-scribbler";
  return "plate-slogan-font-rebel";
}

function getSloganFontSize(text: string, maximum: number) {
  return Number(Math.max(2.15, Math.min(maximum, 84 / Math.max(text.length, 1))).toFixed(2));
}

export function PlatePreview({ compact = false, config, fluid = false, onLogoPositionChange }: { compact?: boolean; config: PlateConfiguration; fluid?: boolean; onLogoPositionChange?: (position: LogoPosition) => void }) {
  const plateRef = useRef<HTMLDivElement>(null);
  const sloganRef = useRef<HTMLDivElement>(null);
  const dragOffsetRef = useRef<LogoPosition>({ x: 0, y: 0 });
  const [uploadedAspectRatio, setUploadedAspectRatio] = useState<number | null>(null);
  const [measuredFlag, setMeasuredFlag] = useState<{ key: string; placement: FlagPlacement } | null>(null);
  const geometry = getPlateGeometry(config);
  const singleLine = geometry.registration.singleLine;
  const [lineOne, lineTwo] = splitRegistration(config, singleLine);
  const logoDefinition = getLogoDefinition(config.logo);
  const logoAsset = config.logo === "Other Logo" ? config.uploadedLogoPreviewUrl : logoDefinition?.assetPath;
  const flagDefinition = getCountryFlagDefinition(config.countryFlag);
  const flagAsset = flagDefinition.assetPath;
  const hasLogo = config.logo !== "No Logo";
  const hasSlogan = config.sloganMode === "custom" && Boolean(config.sloganText);
  const borderSlogan = hasSlogan && config.sloganPlacement === "border" && config.innerBorder !== "None";
  const hasFlag = Boolean(flagAsset);
  const interactiveLogo = hasLogo && Boolean(onLogoPositionChange) && !compact;
  const logoSize = scaleLogoVisualSize(fitLogoVisualSize(geometry, getLogoAspectRatio(config, uploadedAspectRatio)), logoDefinition?.scale);
  const logoPosition = clampLogoPosition(config.logoPosition, config, geometry, logoSize);
  const borderCount = Number(config.innerBorder !== "None") + Number(config.outerBorder !== "None");
  const sloganFontSize = getSloganFontSize(config.sloganText, geometry.slogan.maxFontSizeCqw);
  const frameInset = borderCount === 2 ? geometry.doubleBandCqw : config.innerBorder !== "None" ? geometry.innerInsetCqw + geometry.innerBandCqw : config.outerBorder !== "None" ? geometry.outerBandCqw : 0;
  const flagKey = `${config.countryFlag}:${config.size}:${frameInset}`;
  const flagPlacement = measuredFlag?.key === flagKey ? measuredFlag.placement : flagDefinition.printableRegion;
  const onFlagPlacementChange = useCallback((placement: FlagPlacement) => {
    setMeasuredFlag((previous) => previous?.key === flagKey &&
      Math.abs(previous.placement.left - placement.left) < 0.001 &&
      Math.abs(previous.placement.top - placement.top) < 0.001 &&
      Math.abs(previous.placement.width - placement.width) < 0.001 &&
      Math.abs(previous.placement.height - placement.height) < 0.001
      ? previous : { key: flagKey, placement });
  }, [flagKey]);
  const logoBounds = hasLogo ? {
    left: logoPosition.x - logoSize.widthPercent / 2,
    right: logoPosition.x + logoSize.widthPercent / 2,
    top: (logoPosition.y - logoSize.heightPercent / 2) / geometry.aspectRatio,
    bottom: (logoPosition.y + logoSize.heightPercent / 2) / geometry.aspectRatio,
  } : undefined;
  const outerMaterialClass = config.outerBorder === "Black" ? "plate-canvas-outer-black" : config.outerBorder === "Mirror Silver" ? "plate-canvas-outer-silver" : "";
  const plateStyle = {
    aspectRatio: geometry.aspectRatio,
    "--plate-self-corner-x": `${geometry.cornerRadiusCqw}%`,
    "--plate-self-corner-y": `${geometry.cornerRadiusCqw * geometry.aspectRatio}%`,
    "--plate-corner-radius": `${geometry.cornerRadiusCqw}cqw`,
    "--plate-inner-inset": `${geometry.innerInsetCqw}cqw`,
    "--plate-inner-band": `${geometry.innerBandCqw}cqw`,
    "--plate-outer-band": `${geometry.outerBandCqw}cqw`,
    "--plate-double-band": `${geometry.doubleBandCqw}cqw`,
    "--plate-mixed-band": `${geometry.doubleBandCqw / 2}cqw`,
    "--plate-registration-inset": `${geometry.registration.horizontalInsetPercent}%`,
    "--plate-registration-first-top": `${geometry.registration.firstRowTopPercent}%`,
    "--plate-registration-second-top": `${geometry.registration.secondRowTopPercent}%`,
    "--plate-registration-single-top": `${geometry.registration.singleRowTopPercent}%`,
    "--plate-slogan-bottom": `${geometry.slogan.bottomPercent}%`,
    "--plate-slogan-bordered-bottom": `${geometry.slogan.borderedBottomPercent}%`,
  } as CSSProperties;

  useEffect(() => setUploadedAspectRatio(null), [logoAsset]);

  function updateLogoFromPointer(clientX: number, clientY: number) {
    const bounds = plateRef.current?.getBoundingClientRect();
    if (!bounds || !onLogoPositionChange) return;
    onLogoPositionChange(clampLogoPosition({
      x: ((clientX - bounds.left) / bounds.width) * 100 - dragOffsetRef.current.x,
      y: ((clientY - bounds.top) / bounds.height) * 100 - dragOffsetRef.current.y,
    }, config, geometry, logoSize));
  }

  return (
    <div
      className={`plate-canvas ${singleLine ? "plate-canvas-landscape" : "plate-canvas-stacked"} ${outerMaterialClass} relative mx-auto w-full touch-pan-y select-none overflow-hidden ${compact ? "max-w-[155px]" : fluid ? "max-w-none" : "max-w-[527px]"}`}
      ref={plateRef}
      style={plateStyle}
    >
      <PlateBorderFrame innerBorder={config.innerBorder} outerBorder={config.outerBorder} roadLegal={config.useType === "road-legal"} />

      {hasLogo ? (
        <div
          className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 overflow-hidden ${interactiveLogo ? "cursor-grab touch-none active:cursor-grabbing" : "pointer-events-none"}`}
          onPointerCancel={interactiveLogo ? (event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); } : undefined}
          onPointerDown={interactiveLogo ? (event) => {
            const bounds = plateRef.current?.getBoundingClientRect();
            if (!bounds) return;
            event.preventDefault();
            dragOffsetRef.current = {
              x: ((event.clientX - bounds.left) / bounds.width) * 100 - logoPosition.x,
              y: ((event.clientY - bounds.top) / bounds.height) * 100 - logoPosition.y,
            };
            event.currentTarget.setPointerCapture(event.pointerId);
          } : undefined}
          onPointerMove={interactiveLogo ? (event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) updateLogoFromPointer(event.clientX, event.clientY); } : undefined}
          onPointerUp={interactiveLogo ? (event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); } : undefined}
          style={{ left: `${logoPosition.x}%`, top: `${logoPosition.y}%`, width: `${logoSize.widthPercent}%`, height: `${logoSize.heightPercent}%` }}
        >
          {logoDefinition ? (
            <Image
              alt={`${config.logo} logo`}
              className="pointer-events-none absolute max-w-none"
              draggable={false}
              height={logoDefinition.sourceHeight}
              src={logoDefinition.assetPath}
              style={{
                left: `${-logoDefinition.contentBounds.x / logoDefinition.contentBounds.width * 100}%`,
                top: `${-logoDefinition.contentBounds.y / logoDefinition.contentBounds.height * 100}%`,
                width: `${logoDefinition.sourceWidth / logoDefinition.contentBounds.width * 100}%`,
                height: `${logoDefinition.sourceHeight / logoDefinition.contentBounds.height * 100}%`,
              }}
              width={logoDefinition.sourceWidth}
            />
          ) : logoAsset ? (
            <Image alt={`${config.logo} logo`} className="pointer-events-none object-contain" draggable={false} fill onLoad={(event) => { const image = event.currentTarget; if (image.naturalWidth && image.naturalHeight) setUploadedAspectRatio(image.naturalWidth / image.naturalHeight); }} sizes={compact ? "32px" : "100px"} src={logoAsset} unoptimized={logoAsset.startsWith("blob:")} />
          ) : <span className="grid size-full place-items-center rounded border border-[var(--plate-ink)] text-[2.6cqw] font-bold text-[var(--plate-ink)]">PDF</span>}
        </div>
      ) : null}

      {flagAsset ? (
        <div
          className="plate-flag absolute z-10"
          data-orientation={flagDefinition.orientation}
          style={{
            left: `${flagPlacement.left}%`,
            top: `${flagPlacement.top}%`,
            width: `${flagPlacement.width}%`,
            height: `${flagPlacement.height}%`,
          }}
        >
          <Image
            alt={flagDefinition.label}
            className="object-contain"
            fill
            sizes={compact ? "24px" : "64px"}
            src={flagAsset}
          />
        </div>
      ) : null}

      <PlateRegistration fallbackFontSizeCqw={geometry.registration.fallbackFontSizeCqw} flagRegion={hasFlag ? flagDefinition.printableRegion : undefined} frameInset={frameInset} geometry={geometry} hasFlag={hasFlag} horizontalScale={geometry.registration.horizontalScale} lineOne={lineOne} lineTwo={lineTwo} logoBounds={logoBounds} maxFontSizeCqw={geometry.registration.maxFontSizeCqw} onFlagPlacementChange={hasFlag ? onFlagPlacementChange : undefined} roadLegal={config.useType === "road-legal"} sloganRef={sloganRef} sloganText={borderSlogan ? "" : hasSlogan ? config.sloganText : ""} />

      {hasSlogan && !borderSlogan ? <div className={`plate-slogan plate-slogan-border-${Math.min(borderCount, 2)} ${getSloganFontClass(config.sloganFont)} absolute z-10 text-center text-[var(--plate-ink)]`} ref={sloganRef} style={{ "--plate-slogan-size": `${sloganFontSize}cqw` } as CSSProperties}>{config.sloganText}</div> : null}
      {borderSlogan ? <div className={`plate-slogan-border-gap ${getSloganFontClass(config.sloganFont)}`} style={{ "--plate-slogan-size": `${sloganFontSize}cqw`, "--plate-gap-height": `${frameInset}cqw` } as CSSProperties}>{config.sloganText}</div> : null}

      {config.useType === "road-legal" ? <RoadLegalMarkings hasInnerBorder={config.innerBorder !== "None"} /> : null}
    </div>
  );
}
