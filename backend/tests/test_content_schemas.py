import pytest
from pydantic import ValidationError

from app.schemas.content import ResearchInput
from app.services.seed import approved_articles


def test_owner_supplied_article_is_a_featured_editorial_seed():
    [article] = approved_articles()

    assert article.title == "The Work Behind the Becoming"
    assert article.featured is True
    assert article.destinations == ["journal", "engineering"]
    assert article.cover_id is None
    assert "The work is still in progress. That is the point." in article.content


def test_research_references_accept_http_urls_only():
    fields = {
        "slug": "research-fixture",
        "title": "Research fixture",
        "excerpt": "A short test entry.",
        "content": "A private test body.",
        "category": "Application security",
        "author": "Test author",
        "scope": "An authorized fixture scope.",
        "methodology": "A test methodology.",
        "findings": "No real findings.",
        "remediation": "No remediation advice.",
        "disclosure": "Test only",
        "references": ["https://example.com/reference"],
    }
    research = ResearchInput.model_validate(fields)
    assert str(research.references[0]) == "https://example.com/reference"

    with pytest.raises(ValidationError):
        ResearchInput.model_validate({**fields, "references": ["javascript:alert(1)"]})
