using Echoa.Application.Learning;
using Echoa.Domain.Learning;

namespace Echoa.Application.Tests.Learning;

public sealed class DailyPlanPlannerTests
{
    private readonly DailyPlanPlanner _planner = new();

    [Fact]
    public void Create_returns_balanced_unique_activities_with_first_item_available_at_api_boundary()
    {
        var plan = _planner.Create([]);

        Assert.Equal(5, plan.Count);
        Assert.Equal(5, plan.Select(item => item.ActivityCode).Distinct().Count());
        Assert.Equal(5, plan.Select(item => item.Skill).Distinct().Count());
        Assert.All(plan, item => Assert.InRange(item.DurationMinutes, 1, 240));
    }

    [Fact]
    public void Create_prioritizes_the_weakest_supported_skill_and_ignores_unavailable_speaking()
    {
        var estimates = new[]
        {
            SkillEstimate.Create(Guid.NewGuid(), "en", LearningSkill.Speaking, 1m, 0.9m, "test-v1", DateTimeOffset.UtcNow),
            SkillEstimate.Create(Guid.NewGuid(), "en", LearningSkill.Reading, 4m, 0.5m, "test-v1", DateTimeOffset.UtcNow),
            SkillEstimate.Create(Guid.NewGuid(), "en", LearningSkill.Writing, 3m, 0.5m, "test-v1", DateTimeOffset.UtcNow)
        };

        var plan = _planner.Create(estimates);

        Assert.Equal(LearningSkill.Writing, plan[0].Skill);
        Assert.DoesNotContain(plan, item => item.Skill == LearningSkill.Speaking);
    }
}
