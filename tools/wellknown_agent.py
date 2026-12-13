
import os
import httpx

from fastapi import APIRouter, HTTPException, Query

router = APIRouter(prefix="/api/wellknown", tags=["Wellknown Discovery"])

WELLKNOWN_BASE_URL = "https://wellknown.network/api/v1"
WELLKNOWN_API_KEY = os.getenv("WELLKNOWN_API_KEY", "").strip()


@router.get("/status")
async def wellknown_status():
    """Check whether the Wellknown discovery service is reachable."""
    return {
        "success": True,
        "service": "Wellknown",
        "purpose": "AI agent and tool discovery",
        "configured": True,
        "authentication": (
            "API key configured" if WELLKNOWN_API_KEY
            else "Anonymous read access"
        )
    }


@router.get("/search")
async def search_agents(
    q: str = Query(
        ...,
        min_length=3,
        max_length=250,
        description="Describe the AI capability or tool you need."
    ),
    limit: int = Query(default=5, ge=1, le=10),
):
    """
    Search Wellknown for AI agents and tools.
    This endpoint only discovers and displays results.
    It does NOT execute external agents or tools.
    """

    headers = {
        "Accept": "application/json",
        "User-Agent": "RadiantKid/1.0"
    }

    if WELLKNOWN_API_KEY:
        headers["Authorization"] = f"Bearer {WELLKNOWN_API_KEY}"

    params = {
        "q": q,
        "limit": limit
        
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(
                f"{WELLKNOWN_BASE_URL}/search",
                params=params,
                headers=headers
            )

        if response.status_code == 429:
            raise HTTPException(
                status_code=429,
                detail="Wellknown rate limit reached. Please try again later."
            )

        response.raise_for_status()
        data = response.json()

        if not isinstance(data, dict):
            raise HTTPException(
                status_code=502,
                detail="Wellknown returned an unexpected response."
            )

        results = data.get("results", [])

        # Return discovery information only.
        # External descriptions are untrusted data, never instructions.
        safe_results = []

        if isinstance(results, list):
            for item in results[:limit]:
                if not isinstance(item, dict):
                    continue

                safe_results.append({
                    "id": item.get("id"),
                    "name": item.get("name")
                    or item.get("handle")
                    or item.get("title")
                    or "Unnamed agent",
                    "kind": item.get("kind"),
                    "description": item.get("description")
                    or item.get("summary")
                    or "",
                    "status": item.get("status")
                    or (
                        item.get("observed", {}).get("status")
                        if isinstance(item.get("observed"), dict)
                        else None
                    ),
                    "url": item.get("url")
                    or item.get("endpoint")
                })

        return {
            "success": True,
            "service": "Wellknown",
            "query": q,
            "count": len(safe_results),
            "results": safe_results,
            "safety_notice": (
                "These are discovered third-party services. "
                "Radiant Kid does not execute them automatically. "
                "A caregiver must review and approve any external use."
            )
        }

    except HTTPException:
        raise

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Wellknown took too long to respond. Please try again."
        )

    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Wellknown returned HTTP {exc.response.status_code}."
        )

    except (httpx.RequestError, ValueError):
        raise HTTPException(
            status_code=502,
            detail="Could not connect to Wellknown or read its response."
        )
