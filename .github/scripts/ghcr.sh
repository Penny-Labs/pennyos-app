# Return an empty result for an unpublished package or tag. Fail on other registry errors.
ghcr_tag_digest() {
  local package=$1 tag=$2 response
  if response=$(gh api --paginate --slurp "orgs/Penny-Labs/packages/container/$package/versions?per_page=100" 2>&1); then
    jq -r --arg tag "$tag" '
      [.[][] | select(any(.metadata.container.tags[]?; . == $tag)) | .name]
      | if length == 0 then ""
        elif length == 1 and (.[0] | test("^sha256:[0-9a-f]{64}$")) then .[0]
        else error("Expected one valid digest for " + $tag)
        end
    ' <<< "$response"
  elif [[ "$response" != *'(HTTP 404)'* ]]; then
    printf 'Could not look up %s:%s in GitHub Packages\n%s\n' "$package" "$tag" "$response" >&2
    return 1
  fi
}
