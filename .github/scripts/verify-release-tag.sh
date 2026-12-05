#!/usr/bin/env bash
# Refuse a release tag that does not match the code it publishes (ADR-0013 D6).
#
# Releases are 5.x, built from the repository root. The tag must equal .version — otherwise an image would be
# published under another version's name.
#
# Usage: verify-release-tag.sh <ref-type> <ref-name>
# Prints the chosen build context; when $GITHUB_OUTPUT is set, also writes context= and dockerfile= to it.
set -euo pipefail

REF_TYPE="${1:?ref type (github.ref_type)}"
REF_NAME="${2:?ref name (github.ref_name)}"

if [ "${REF_TYPE}" != "tag" ]; then
  echo "❌ This workflow publishes a release image and must run from a version tag (got ${REF_TYPE} '${REF_NAME}')."
  echo "   Publishing from a branch would overwrite ':latest' with an unreleased codebase."
  exit 1
fi

TAG_VERSION="${REF_NAME#v}"
CONTEXT="."
case "${TAG_VERSION}" in
  5.*) ;;
  *)
    echo "❌ Tag '${REF_NAME}' is not a release line this workflow knows (v5.x)."
    echo "   A new release line needs this script updated (ADR-0013 D6)."
    exit 1
    ;;
esac

if [ ! -f "${CONTEXT}/.version" ] || [ ! -f "${CONTEXT}/Dockerfile" ]; then
  echo "❌ ${CONTEXT} has no .version/Dockerfile — nothing to publish for '${REF_NAME}'."
  exit 1
fi

CODE_VERSION="$(tr -d '[:space:]' < "${CONTEXT}/.version")"
if [ "${TAG_VERSION}" != "${CODE_VERSION}" ]; then
  echo "❌ Tag '${REF_NAME}' (${TAG_VERSION}) does not match the version ${CODE_VERSION} of the codebase it builds (${CONTEXT})."
  echo "   Bump ${CONTEXT}/.version first, or tag the right version (ADR-0013 D6)."
  exit 1
fi

echo "✅ Tag ${REF_NAME} matches ${CONTEXT}/.version (${CODE_VERSION}); building ${CONTEXT}."
if [ -n "${GITHUB_OUTPUT:-}" ]; then
  { echo "context=${CONTEXT}"; echo "dockerfile=${CONTEXT}/Dockerfile"; } >> "${GITHUB_OUTPUT}"
fi
