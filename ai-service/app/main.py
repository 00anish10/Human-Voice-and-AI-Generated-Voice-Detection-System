from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

MODEL_VERSION = "heuristic-1.0.0"

app = FastAPI(
    title="Voice Detection AI Service",
    description="Human vs AI-generated voice detection service",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AudioFeatures(BaseModel):
    durationSec: float = Field(gt=0, le=60 * 60)
    sampleRate: float = Field(gt=0, le=384_000)
    channels: int = Field(gt=0, le=8)
    rmsDb: float = Field(ge=-160, le=20)
    spectralCentroidHz: float = Field(ge=0, le=48_000)
    zeroCrossingRate: float = Field(ge=0, le=1)
    dynamicRangeDb: float = Field(ge=0, le=160)
    spectralFlatness: float = Field(ge=0, le=1)
    peak: float = Field(ge=0, le=1)


class AnalyzeRequest(BaseModel):
    features: AudioFeatures
    fileSize: int = Field(ge=0)
    threshold: float = Field(default=0.6, ge=0.5, le=0.95)


class AnalyzeResponse(BaseModel):
    aiProbability: float
    modelVersion: str = MODEL_VERSION


def clamp(value: float, low: float, high: float) -> float:
    return min(high, max(low, value))


def scale(value: float, start: float, span: float) -> float:
    return clamp((value - start) / span, 0.0, 1.0)


@app.get("/health")
async def health() -> dict[str, object]:
    return {
        "status": "ok",
        "service": "ai-service",
        "engine": MODEL_VERSION,
        "model_ready": True,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/analyze", response_model=AnalyzeResponse)
async def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    features = payload.features

    flatness = scale(features.spectralFlatness, 0.04, 0.4)
    zero_crossing = scale(features.zeroCrossingRate, 0.04, 0.22)
    centroid = scale(features.spectralCentroidHz, 1_200, 4_200)
    compression = scale(16 - features.dynamicRangeDb, 0, 16)
    loudness = scale(abs(features.rmsDb), 12, 30)

    raw = (
        0.16
        + 0.3 * flatness
        + 0.23 * zero_crossing
        + 0.17 * centroid
        + 0.18 * compression
        + 0.06 * loudness
    )

    ai_probability = round(clamp(raw, 0.03, 0.97), 4)
    return AnalyzeResponse(aiProbability=ai_probability)
